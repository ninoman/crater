import { describe, expect, it } from 'vitest';
import type { SyncingActivity, SyncStep } from '../../shared/sync';
import {
  isStalled,
  STALLED_AFTER_MS,
  storyReady,
  syncingWait,
  trackProgress,
  type WaitInput,
} from './waitView';

const activity = (
  step: SyncStep,
  steps: SyncStep[],
  purchasesFetched = 0,
  more: Partial<SyncingActivity> = {},
): SyncingActivity => ({
  state: 'syncing',
  mode: 'full',
  step,
  steps,
  itemsFetched: 0,
  collectionFetched: 0,
  followingFetched: 0,
  purchasesFetched,
  ...more,
});

// 1.5 s paced wait + 0.5 s answer = 2 s a request.
const input = (overrides: Partial<WaitInput>): WaitInput => ({
  activity: null,
  owned: 0,
  collectionSize: 1190,
  collectionBatchSize: 100,
  paceMs: 1500,
  throttled: false,
  stalled: false,
  now: 1_000_000,
  ...overrides,
});

describe('syncingWait', () => {
  it('lists the parts in the order they run, purchases first while the page waits', () => {
    const wait = syncingWait(input({ activity: activity('purchases', ['purchases'], 460) }));
    expect(wait).toMatchObject({
      state: 'syncing',
      steps: [
        { part: 'purchases', status: 'now' },
        { part: 'collection', status: 'next' },
      ],
      reading: { list: 'purchases', read: 460, expected: 1190 },
      retryInMs: null,
    });
  });

  it('counts what is left of the purchases, the collection, its side lists and the short lists', () => {
    const wait = syncingWait(input({ activity: activity('purchases', ['purchases'], 460) }));
    // 73 purchase pages + 12 collection pages + 2 side lists + 2 short lists, 2 s each.
    expect(wait.state === 'syncing' && wait.etaMs).toBe((73 + 12 + 2 + 2) * 2000);
  });

  it('counts only the purchases once the collection is done', () => {
    const steps: SyncStep[] = ['wishlist', 'following', 'collection', 'purchases'];
    const wait = syncingWait(
      input({ activity: activity('purchases', steps, 1100), owned: 1190, collectionSize: null }),
    );
    expect(wait).toMatchObject({
      steps: [
        { part: 'collection', status: 'done' },
        { part: 'purchases', status: 'now' },
      ],
      // Without Bandcamp's count, what you own stands in for it.
      reading: { list: 'purchases', read: 1100, expected: 1190 },
      etaMs: 9 * 2000,
    });
  });

  it('has no estimate before the collection size is known', () => {
    const wait = syncingWait(
      input({
        activity: activity('collection', ['wishlist', 'following', 'collection']),
        owned: 400,
        collectionSize: null,
      }),
    );
    expect(wait).toMatchObject({
      reading: { list: 'collection', read: 0, expected: null },
      etaMs: null,
    });
  });

  it('shows the collection read against its size once purchases are done', () => {
    const steps: SyncStep[] = ['purchases', 'wishlist', 'following', 'collection'];
    const wait = syncingWait(
      input({
        activity: activity('collection', steps, 1190, { collectionFetched: 640 }),
        collectionSize: 1176,
      }),
    );
    expect(wait).toMatchObject({
      steps: [
        { part: 'purchases', status: 'done' },
        { part: 'collection', status: 'now' },
      ],
      reading: { list: 'collection', read: 640, expected: 1176 },
      // 6 collection pages + 2 side lists.
      etaMs: 8 * 2000,
    });
  });

  it('counts the short lists read between purchases and the collection as the collection step', () => {
    const wait = syncingWait(
      input({
        activity: activity('wishlist', ['purchases', 'wishlist'], 1190, { itemsFetched: 157 }),
      }),
    );
    expect(wait).toMatchObject({
      steps: [
        { part: 'purchases', status: 'done' },
        { part: 'collection', status: 'now' },
      ],
      reading: { list: 'wishlist', read: 157, expected: null },
    });
  });

  it('adds a back-off to the estimate and counts down to the retry', () => {
    const going = activity('purchases', ['purchases'], 460);
    const plain = syncingWait(input({ activity: going }));
    const waiting = syncingWait(input({ activity: { ...going, retryAt: 1_000_000 + 102_000 } }));
    expect(waiting).toMatchObject({ retryInMs: 102_000 });
    if (plain.state !== 'syncing' || waiting.state !== 'syncing') throw new Error('not syncing');
    expect(waiting.etaMs).toBe((plain.etaMs ?? 0) + 102_000);
  });

  it('is slowed when Bandcamp pushed back or nothing moved', () => {
    const going = activity('purchases', ['purchases'], 10);
    expect(syncingWait(input({ activity: going }))).toMatchObject({ slowed: false });
    expect(syncingWait(input({ activity: going, throttled: true }))).toMatchObject({
      slowed: true,
    });
    expect(syncingWait(input({ activity: going, stalled: true }))).toMatchObject({ slowed: true });
  });
});

describe('progress', () => {
  it('reads as stalled only after a while without anything new', () => {
    let seen = trackProgress({ mark: '', at: 0 }, '10:0:collection', 1000);
    seen = trackProgress(seen, '10:0:collection', 20_000);
    expect(seen.at).toBe(1000);
    expect(isStalled(seen, 1000 + STALLED_AFTER_MS)).toBe(false);
    expect(isStalled(seen, 1001 + STALLED_AFTER_MS)).toBe(true);
    expect(trackProgress(seen, '20:0:collection', 40_000)).toEqual({
      mark: '20:0:collection',
      at: 40_000,
    });
  });
});

describe('storyReady', () => {
  it('waits for a first sync', () => {
    expect(storyReady({ syncedAt: null, purchasesRead: true }, true)).toBe(false);
  });

  it('waits for purchases a finished sync never read, as after importing an older backup', () => {
    expect(storyReady({ syncedAt: 5 }, false)).toBe(false);
    expect(storyReady({ syncedAt: 5, purchasesRead: true }, false)).toBe(true);
  });

  it('plays without money once a sync started for the purchases has tried', () => {
    expect(storyReady({ syncedAt: 5 }, true)).toBe(true);
  });
});
