// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PreviewTrack } from '../bandcamp';
import type { Bpm } from '../shared/bpm';
import { type BpmView, bpmStore, useBpm } from './bpmStore';
import { useBpmDetection } from './useBpmDetection';

// One part is enough here, and its BPM is what the worker answered as audio.
vi.mock('./detectBpm', () => ({
  detectBpm: async (readPart: (part: 0) => Promise<string | null>) => {
    const audio = await readPart(0);
    return audio === null ? null : { bpm: Number(audio) };
  },
}));

const track = (id: number): PreviewTrack => ({
  itemKey: `t${id}`,
  title: `Track ${id}`,
  streamUrl: `https://t4.bcbits.com/stream/${id}`,
  duration: 300,
});
const ONE = track(1);
const TWO = track(2);

let root: Root;
let view: BpmView | null;
let sent: string[];
let saved: Map<string, Bpm>;
let autoBpm: boolean;
/** The worker's answers; a test may hold one back. */
let access: 'allowed' | 'refused' | 'elsewhere';
let audio: () => Promise<unknown>;
let listeners: Set<(message: unknown) => void>;

function Player({ playing, on }: { playing: PreviewTrack | null; on: boolean }) {
  useBpmDetection(
    playing
      ? {
          state: 'ready',
          track: playing,
          trackIndex: 0,
          trackCount: 1,
          playing: on,
          position: 0,
          duration: 300,
        }
      : { state: 'idle' },
  );
  view = useBpm();
  return null;
}

const play = (playing: PreviewTrack | null, on = true) =>
  act(async () => root.render(<Player playing={playing} on={on} />));
const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
const ask = () => act(async () => bpmStore.ask());

async function reply({ type, payload }: { type: string; payload: Record<string, unknown> }) {
  sent.push(type);
  if (type === 'getTrackBpm') {
    const key = String(payload.trackKey);
    return saved.has(key) ? { bpm: saved.get(key) } : null;
  }
  if (type === 'saveTrackBpm') saved.set(String(payload.trackKey), payload.bpm as Bpm);
  if (type === 'askForStreamAccess') return access;
  if (type === 'getTrackAudio') return audio();
  return null;
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers();
  sent = [];
  saved = new Map();
  autoBpm = false;
  access = 'allowed';
  audio = async () => ({ state: 'ready', mp3: '128' });
  listeners ??= new Set();
  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: {
        addListener: (listener: (message: unknown) => void) => listeners.add(listener),
        removeListener: (listener: (message: unknown) => void) => listeners.delete(listener),
      },
      sendMessage: async (message: { type: string; payload: Record<string, unknown> }) => ({
        ok: true,
        data: await reply(message),
      }),
    },
    storage: { local: { get: async () => ({ autoBpm }) } },
  });
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  await play(null);
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('downloads nothing by itself while the setting is off', async () => {
  await play(ONE);
  await wait(5000);
  expect(view).toEqual({ state: 'unknown' });
  expect(sent).toEqual(['getTrackBpm']);
});

it('detects on a click and saves the result', async () => {
  await play(ONE);
  await ask();
  expect(view).toEqual({ state: 'known', bpm: 128 });
  expect(saved.get('t1')).toBe(128);
});

it('shows a saved result without a download, a dash included', async () => {
  saved.set('t1', 130).set('t2', null);
  autoBpm = true;
  await play(ONE);
  expect(view).toEqual({ state: 'known', bpm: 130 });
  await play(TWO);
  await wait(5000);
  expect(view).toEqual({ state: 'known', bpm: null });
  expect(sent).not.toContain('getTrackAudio');
});

it('with the setting on, detects a track once it has played a moment', async () => {
  autoBpm = true;
  await play(ONE, false);
  await wait(5000);
  expect(sent).not.toContain('getTrackAudio');
  await play(ONE);
  await wait(1000);
  await play(TWO);
  await wait(1000);
  expect(sent).not.toContain('getTrackAudio');
  await wait(1000);
  expect(saved).toEqual(new Map([['t2', 128]]));
});

it('cancels on a skip, and a late answer never shows on the next track', async () => {
  let answer: (value: unknown) => void = () => {};
  audio = () => new Promise((resolve) => (answer = resolve));
  await play(ONE);
  await ask();
  expect(view).toEqual({ state: 'detecting' });

  await play(TWO);
  expect(sent).toContain('stopTrackAudio');
  await act(async () => answer({ state: 'ready', mp3: '99' }));
  expect(view).toEqual({ state: 'unknown' });
});

it('goes back to the question when access is refused or was removed', async () => {
  access = 'refused';
  await play(ONE);
  await ask();
  expect(view).toEqual({ state: 'unknown' });
  expect(sent).not.toContain('getTrackAudio');

  autoBpm = true;
  audio = async () => ({ state: 'no-access' });
  await play(TWO);
  await wait(2000);
  expect(sent).toContain('getTrackAudio');
  expect(view).toEqual({ state: 'unknown' });
  expect(saved.size).toBe(0);
});

it('goes on once access is given on our own page', async () => {
  access = 'elsewhere';
  await play(ONE);
  await ask();
  expect(view).toEqual({ state: 'unknown' });
  await act(async () => {
    for (const listener of listeners) listener({ event: 'streamAccessAllowed', payload: {} });
  });
  expect(view).toEqual({ state: 'known', bpm: 128 });
});

it('allows another try after a failed download', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  audio = async () => Promise.reject(new Error('offline'));
  await play(ONE);
  await ask();
  expect(view).toEqual({ state: 'unknown' });
  expect(saved.size).toBe(0);
  warn.mockRestore();
});
