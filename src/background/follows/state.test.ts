import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chromeFollowsStore } from './state';

let data: Record<string, unknown>;

beforeEach(() => {
  data = {};
  // Reads and writes yield, so overlapping saves interleave like the real storage.
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (keys: string[]) => {
          await Promise.resolve();
          return Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, data[k]]));
        },
        set: async (items: Record<string, unknown>) => {
          await Promise.resolve();
          Object.assign(data, items);
        },
      },
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('chromeFollowsStore', () => {
  it('starts empty', async () => {
    expect(await chromeFollowsStore.load()).toEqual({ lastVisitAt: null, lastNotifiedAt: null });
  });

  it('keeps both fields when saves overlap', async () => {
    await Promise.all([
      chromeFollowsStore.save({ lastVisitAt: 5 }),
      chromeFollowsStore.save({ lastNotifiedAt: 7 }),
    ]);

    expect(await chromeFollowsStore.load()).toEqual({ lastVisitAt: 5, lastNotifiedAt: 7 });
  });

  it('reads the old single-object state until a field is saved', async () => {
    data.followsDigest = { lastVisitAt: 1, lastNotifiedAt: 2 };

    expect(await chromeFollowsStore.load()).toEqual({ lastVisitAt: 1, lastNotifiedAt: 2 });
    expect(await chromeFollowsStore.save({ lastVisitAt: 9 })).toEqual({
      lastVisitAt: 9,
      lastNotifiedAt: 2,
    });
  });
});
