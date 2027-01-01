import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, type Mock, vi } from 'vitest';
import { CraterDb } from '../db';
import { bpmHandlers } from './bpm';

const TAB = { tab: { id: 1 } } as chrome.runtime.MessageSender;
const STREAM = { streamUrl: 'https://t4.bcbits.com/stream/1', duration: 300, part: 0 } as const;

let db: CraterDb;
let handlers: ReturnType<typeof bpmHandlers>;
let allowed: boolean;
let request: Mock<() => Promise<boolean>>;
let createTab: Mock<(tab: { url: string }) => Promise<void>>;
let save: Mock<(items: Record<string, unknown>) => Promise<void>>;
let fetched: Mock<(url: string, init: RequestInit) => Promise<Response>>;

beforeEach(async () => {
  allowed = true;
  request = vi.fn(async () => true);
  createTab = vi.fn(async () => undefined);
  save = vi.fn(async () => undefined);
  fetched = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 206 }));
  vi.stubGlobal('fetch', fetched);
  vi.stubGlobal('chrome', {
    permissions: { contains: async () => allowed, request },
    tabs: { create: createTab },
    runtime: { getURL: (path: string) => `chrome-extension://crater/${path}` },
    storage: { local: { set: save } },
  });
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  handlers = bpmHandlers(db);
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

/** A download that only ends when it's cancelled. */
function hang() {
  fetched.mockImplementationOnce(
    (_, init) =>
      new Promise((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('cancelled')));
      }),
  );
}

it('reads a part of a track', async () => {
  expect(await handlers.getTrackAudio(STREAM, TAB)).toEqual({
    state: 'ready',
    mp3: btoa('\x01\x02\x03'),
  });
});

it('downloads nothing once access is removed', async () => {
  allowed = false;
  expect(await handlers.getTrackAudio(STREAM, TAB)).toEqual({ state: 'no-access' });
  expect(fetched).not.toHaveBeenCalled();
});

it('cancels a download when the tab skips or asks for the next track', async () => {
  hang();
  const skipped = expect(handlers.getTrackAudio(STREAM, TAB)).rejects.toThrow('cancelled');
  await vi.waitFor(() => expect(fetched).toHaveBeenCalledTimes(1));
  handlers.stopTrackAudio({}, TAB);
  await skipped;

  hang();
  const replaced = expect(handlers.getTrackAudio(STREAM, TAB)).rejects.toThrow('cancelled');
  await vi.waitFor(() => expect(fetched).toHaveBeenCalledTimes(2));
  await handlers.getTrackAudio(STREAM, TAB);
  await replaced;
});

it('asks for access before anything else, while the click still counts', () => {
  allowed = false;
  void handlers.askForStreamAccess();
  expect(request).toHaveBeenCalledOnce();
});

it('passes on a refusal and leaves the setting alone', async () => {
  allowed = false;
  request.mockResolvedValue(false);
  expect(await handlers.askForStreamAccess()).toBe('refused');
  expect(save).not.toHaveBeenCalled();
  expect(createTab).not.toHaveBeenCalled();
});

it("doesn't turn the setting on with access given for one track", async () => {
  allowed = false;
  expect(await handlers.askForStreamAccess()).toBe('allowed');
  expect(save).toHaveBeenCalledWith({ autoBpm: false });
});

it('opens our own page where the browser will not ask from a message', async () => {
  allowed = false;
  request.mockRejectedValue(new Error('must be called during a user gesture'));
  expect(await handlers.askForStreamAccess()).toBe('elsewhere');
  expect(createTab.mock.calls[0]?.[0].url).toContain('src/streamAccess/index.html');
});

it('keeps results, and ignores those of an older way of detecting', async () => {
  expect(await handlers.getTrackBpm({ trackKey: 't1' })).toBeNull();
  await handlers.saveTrackBpm({ trackKey: 't1', bpm: 128 });
  await handlers.saveTrackBpm({ trackKey: 't2', bpm: null });
  await db.trackBpms.put({ trackKey: 't3', bpm: 102.4, method: 1 });
  expect(await handlers.getTrackBpm({ trackKey: 't1' })).toEqual({ bpm: 128 });
  expect(await handlers.getTrackBpm({ trackKey: 't2' })).toEqual({ bpm: null });
  expect(await handlers.getTrackBpm({ trackKey: 't3' })).toBeNull();
});
