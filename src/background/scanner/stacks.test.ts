import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureJson } from '../../../tests/fixtures';
import { parseApiRelease, type ItemKey } from '../../bandcamp';
import {
  CraterDb,
  enqueue,
  enqueueAt,
  fanJob,
  focusRelease,
  upsertReleasePageItem,
} from '../../db';
import { DEFAULT_SETTINGS } from '../../shared/settings';
import type { StackRelease } from '../../shared/scan';
import { fetchJson, fetchText } from '../http';
import { BACKGROUND, FOREGROUND, SEED_FANS } from './priority';
import { drainQueue, type SchedulerDeps } from './scheduler';
import {
  forgetStacks,
  onStackStep,
  queueStackRead,
  STACK_FANS,
  stackReadStatuses,
  type StackLine,
  type WaitingStack,
} from './stacks';
import { INITIAL_SCANNER_STATE, type ScannerState, type ScannerStore } from './state';

// Stack reads (decisions §36), end to end on a fake bandcamp.com. Releases sit on a custom
// domain, so they're read through the API (decisions §5), as most stack releases from a label
// shop would be.

const START = new Date(2026, 10, 28, 12, 0, 0).getTime();
const DAY_S = 24 * 60 * 60;

/** Release n (key `a<n>`) has `supporters[n]` buyers, fan ids n·1000 + 1, + 2, … */
function fakeBandcamp(supporters: Record<number, number>) {
  const requests: string[] = [];
  const fansOf = (id: number) =>
    Array.from({ length: supporters[id] ?? 0 }, (_, i) => id * 1000 + i + 1);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const body = JSON.parse(init.body as string) as Record<string, unknown>;
      if (url.endsWith('/tralbum_details')) {
        requests.push(`release ${body.tralbum_id}`);
        return Response.json(releaseJson(Number(body.tralbum_id)));
      }
      if (url.endsWith('/thumbs')) {
        const id = Number(body.tralbum_id);
        requests.push(`supporters ${id}`);
        const all = fansOf(id);
        const after = Number(String(body.token).split(':')[2]);
        const start = Number.isNaN(after) || after === 0 ? 0 : all.indexOf(after) + 1;
        const page = all.slice(start, start + Number(body.count));
        const results = page.map((fanId) => ({
          fan_id: fanId,
          username: `fan${fanId}`,
          name: `Fan ${fanId}`,
          image_id: null,
          token: `1:${START / 1000 - DAY_S}:${fanId}:0:1:0`,
        }));
        return Response.json({ results, more_available: start + page.length < all.length });
      }
      if (url.endsWith('/reviews')) return Response.json({ results: [], more_available: false });
      // A collection read: more than one read's worth, so only a full scan would page on.
      requests.push(`fan ${body.fan_id}`);
      const items = Array.from({ length: Number(body.count) }, (_, i) => rawAlbum(i + 1));
      return Response.json({ items, more_available: true, last_token: null });
    }),
  );
  return requests;
}

function rawAlbum(position: number) {
  return {
    token: `p:${position}`,
    item_type: 'album',
    tralbum_id: 90_000 + position,
    tralbum_type: 'a',
    album_id: null,
    item_title: `Album ${position}`,
    band_id: 1,
    band_name: 'Artist',
    also_collected_count: 3,
    item_art_id: null,
    item_url: `https://artist.bandcamp.com/album/${position}`,
    purchased: '19 Oct 2026 17:18:45 GMT',
  };
}

function releaseJson(id: number) {
  const base = fixtureJson('tralbum_details-custom-domain.json') as Record<string, unknown>;
  return { ...base, id, bandcamp_url: `https://label.example/album/r${id}` };
}

/** A release we know the seller of, as a page you once saw would leave it. */
async function knownRelease(id: number): Promise<StackRelease> {
  const { item } = parseApiRelease(releaseJson(id));
  await upsertReleasePageItem(db, item);
  return { itemKey: item.itemKey, url: item.url };
}

function memoryStore(): ScannerStore & { state: ScannerState } {
  return {
    state: { ...INITIAL_SCANNER_STATE },
    async load() {
      return this.state;
    },
    async save(patch) {
      this.state = { ...this.state, ...patch };
      return this.state;
    },
  };
}

function memoryLine(): StackLine & { waiting: WaitingStack[] } {
  return {
    waiting: [],
    async load() {
      return structuredClone(this.waiting);
    },
    async save(waiting) {
      this.waiting = waiting;
    },
  };
}

let db: CraterDb;
let line: ReturnType<typeof memoryLine>;

function deps(): SchedulerDeps {
  return {
    db,
    fetchJson,
    fetchText,
    store: memoryStore(),
    loadSettings: async () => DEFAULT_SETTINGS,
    now: Date.now,
    sleep: async (ms) => void vi.setSystemTime(Date.now() + ms),
    random: () => 0.5,
    owner: 'worker-1',
    waitForOwnSync: async () => {},
    onStep: (job, event) => onStackStep(db, line, job, event, Date.now()),
    logError: async () => {},
  };
}

async function status(stackId: number, releases: StackRelease[], budgetSpent = false) {
  const [one] = await stackReadStatuses(db, line, [{ stackId, releases }], Date.now(), budgetSpent);
  if (!one) throw new Error('no status');
  return one;
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(START);
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  line = memoryLine();
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await db.delete();
});

describe('a stack read', () => {
  it('reads 5 unread releases, the top 100 buyers of each with one quick read, and skips fresh ones', async () => {
    const requests = fakeBandcamp({ 1: 0, 2: 130, 3: 2, 4: 2, 5: 2, 6: 2, 7: 2 });
    const releases = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(knownRelease));
    // Release 1 was listed yesterday, so it costs nothing.
    await db.releaseSupporters.put({ itemKey: 'a1', fanIds: [], fetchedAt: START - DAY_S * 1000 });
    const unknownSeller = { itemKey: 'a8' as ItemKey, url: 'https://other.example/album/r8' };

    await queueStackRead(db, line, 1, [...releases, unknownSeller], START);
    expect((await db.queue.toArray()).map((job) => [job.target, job.stack])).toEqual(
      ['a2', 'a3', 'a4', 'a5', 'a6'].map((key) => [key, 1]),
    );
    expect(await status(1, [...releases, unknownSeller])).toMatchObject({
      ready: 1,
      reading: 5,
      unread: 2,
      ahead: 0,
      waitingForBudget: false,
    });
    expect((await status(1, [...releases, unknownSeller])).releases).toMatchObject({
      a1: 'ready',
      a2: 'reading',
      a7: 'unread',
      a8: 'unreadable',
    });

    expect(await drainQueue(deps())).toBe('idle');

    const fanReads = requests.filter((request) => request.startsWith('fan '));
    expect(fanReads).toHaveLength(STACK_FANS + 4 * 2);
    expect(new Set(fanReads).size).toBe(fanReads.length); // one read each, no full scan
    expect(fanReads.filter((request) => request.startsWith('fan 2'))).toEqual(
      Array.from({ length: STACK_FANS }, (_, i) => `fan ${2001 + i}`),
    );
    expect((await db.fans.get(2001))?.status).toBe('quick');
    expect((await db.fans.get(2101))?.status).toBe('queued'); // past the top 100
    expect(requests).not.toContain('release 7');
    expect(await status(1, [...releases, unknownSeller])).toMatchObject({
      ready: 6,
      reading: 0,
      unread: 2,
    });
    // About 120 requests through fake-indexeddb, slow when the whole suite runs at once.
  }, 30_000);

  it('reads 3 stacks at once, and starts the 4th when one is done', async () => {
    const requests = fakeBandcamp({ 1: 2, 2: 2, 3: 2, 4: 2 });
    const stacks = await Promise.all([1, 2, 3, 4].map(async (id) => [await knownRelease(id)]));
    for (const [i, releases] of stacks.entries()) {
      vi.setSystemTime(START + i);
      await queueStackRead(db, line, i + 1, releases, Date.now());
    }

    expect((await db.queue.toArray()).map((job) => job.target)).toEqual(['a1', 'a2', 'a3']);
    expect(await status(4, stacks[3] ?? [])).toMatchObject({
      ready: 0,
      reading: 0,
      unread: 1,
      ahead: 3,
      waitingForBudget: false,
    });
    expect(await status(4, stacks[3] ?? [], true)).toMatchObject({ waitingForBudget: true });
    expect(await status(1, stacks[0] ?? [], true)).toMatchObject({
      reading: 1,
      ahead: 0,
      waitingForBudget: true,
    });

    expect(await drainQueue(deps())).toBe('idle');

    // Stack 1 is first in line, so stack 4 starts once its fans are read.
    const fourth = requests.indexOf('release 4');
    expect(fourth).toBeGreaterThan(requests.lastIndexOf('fan 1002'));
    expect(fourth).toBeGreaterThan(requests.indexOf('release 3'));
    expect(line.waiting).toEqual([]);
    expect(await status(4, stacks[3] ?? [])).toMatchObject({ ready: 1, ahead: 0 });
  });

  it('reads a buyer once: reading the stack again queues nothing', async () => {
    const requests = fakeBandcamp({ 1: 2 });
    const releases = [await knownRelease(1)];
    await queueStackRead(db, line, 1, releases, START);
    expect(await drainQueue(deps())).toBe('idle');
    const before = requests.length;

    await queueStackRead(db, line, 1, releases, Date.now());
    expect(await db.queue.count()).toBe(0);
    expect(await drainQueue(deps())).toBe('idle');
    expect(requests.length).toBe(before);
    expect(await status(1, releases)).toMatchObject({ ready: 1, reading: 0, buyersLeft: 0 });
  });

  it('reads an unread release before topping up read ones with buyers left', async () => {
    fakeBandcamp({ 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 });
    const releases = await Promise.all([1, 2, 3, 4, 5, 6].map(knownRelease));
    await queueStackRead(db, line, 1, releases.slice(0, 5), START);
    expect(await drainQueue(deps())).toBe('idle');
    // One buyer of each read release failed, so each has a buyer left to read.
    await db.fans.bulkUpdate(
      [1, 2, 3, 4, 5].map((id) => ({ key: id * 1000 + 1, changes: { status: 'error' } })),
    );

    await queueStackRead(db, line, 1, releases, Date.now());
    const jobs = await db.queue.toArray();
    expect(jobs.filter((job) => job.kind === 'release').map((job) => job.target)).toEqual(['a6']);
    expect(jobs.filter((job) => job.kind === 'fan')).toHaveLength(4);
  }, 30_000);

  it('gives a waiting seed fan its quick read, then sends its full scan back to wait', async () => {
    const requests = fakeBandcamp({ 1: 1 });
    const releases = [await knownRelease(1)];
    await queueStackRead(db, line, 1, releases, START);
    await enqueueAt(db, [{ spec: fanJob(1001, 'a1'), at: START }], SEED_FANS);
    const steps: [number, number | undefined, string][] = [];
    const base = deps();
    const run = {
      ...base,
      loadSettings: async () => ({ ...DEFAULT_SETTINGS, collectionCap: 300 }),
      onStep: async (job: Parameters<SchedulerDeps['onStep']>[0], event: string) => {
        if (job.kind === 'fan') steps.push([job.priority, job.stack, event]);
        await base.onStep(job, event as Parameters<SchedulerDeps['onStep']>[1]);
      },
    };

    expect(await drainQueue(run)).toBe('idle');
    expect(steps[0]).toEqual([BACKGROUND, 1, 'read']);
    expect(steps.slice(1).every(([priority, stack]) => priority === SEED_FANS && !stack)).toBe(
      true,
    );
    expect(requests.filter((request) => request === 'fan 1001').length).toBeGreaterThan(1);
  }, 30_000);

  it('counts a shared release as reading for every stack that has it', async () => {
    fakeBandcamp({ 1: 2 });
    const shared = await knownRelease(1);
    await queueStackRead(db, line, 1, [shared], START);
    // Stack 1's list read finishes, which queues its buyers under stack 1.
    await db.releaseSupporters.put({ itemKey: 'a1', fanIds: [1001, 1002], fetchedAt: START });
    await db.queue.clear();
    await enqueueAt(
      db,
      [1001, 1002].map((fanId) => ({ spec: { ...fanJob(fanId, 'a1'), stack: 1 }, at: START })),
      BACKGROUND,
    );

    expect(await status(2, [shared])).toMatchObject({ reading: 1, buyersLeft: 2 });
  });

  it("gives a deleted stack's place to the next in line", async () => {
    fakeBandcamp({ 1: 2, 2: 2, 3: 2, 4: 2 });
    const stacks = await Promise.all([1, 2, 3, 4].map(async (id) => [await knownRelease(id)]));
    for (const [i, releases] of stacks.entries()) {
      await queueStackRead(db, line, i + 1, releases, START + i);
    }
    expect(line.waiting.map((entry) => entry.stackId)).toEqual([4]);

    await db.queue.filter((job) => job.stack === 1).delete();
    await forgetStacks(db, line, [1], START + 10);
    expect(line.waiting).toEqual([]);
    expect((await db.queue.toArray()).map((job) => job.target).sort()).toEqual(['a2', 'a3', 'a4']);
  });

  it('lets a release page you open go first', async () => {
    const requests = fakeBandcamp({ 1: 2, 2: 2 });
    const stacked = await knownRelease(1);
    const opened = await knownRelease(2);
    await queueStackRead(db, line, 1, [stacked], START);

    vi.setSystemTime(START + 1000);
    await enqueue(
      db,
      [{ kind: 'release', target: opened.itemKey, url: opened.url }],
      FOREGROUND,
      Date.now(),
    );
    await focusRelease(db, opened.itemKey, [], FOREGROUND, BACKGROUND);

    expect(await drainQueue(deps())).toBe('idle');
    expect(requests.slice(0, 5)).toEqual([
      'release 2',
      'supporters 2',
      'fan 2001',
      'fan 2002',
      'release 1',
    ]);
  });
});
