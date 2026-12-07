import { describe, expect, it } from 'vitest';
import type { BandcampRequest } from '../bandcamp';
import { HttpError, NetworkError } from './http';
import { INITIAL_PACE } from './scanner/pace';
import type { ScannerState, ScannerStore } from './scanner/state';
import { retryWhenThrottled, syncFailure } from './syncRetry';

const REQUEST: BandcampRequest = {
  url: 'https://bandcamp.com/api/orderhistory/1/get_items',
  init: {},
};

function memoryStore(): ScannerStore & { pace: () => number } {
  let state = { pace: INITIAL_PACE } as ScannerState;
  return {
    load: async () => state,
    save: async (patch) => (state = { ...state, ...patch }),
    pace: () => state.pace.factor,
  };
}

/** Answers 429 `throttles` times, then data. */
function bandcamp(throttles: number, error: () => Error = () => new HttpError(429, REQUEST.url)) {
  let calls = 0;
  return {
    fetchJson: async () => {
      calls++;
      if (calls <= throttles) throw error();
      return { ok: true };
    },
    calls: () => calls,
  };
}

describe('retryWhenThrottled', () => {
  it('waits 1, 2, then 4 minutes and carries on, slowing the shared pace', async () => {
    const store = memoryStore();
    const waits: number[] = [];
    const site = bandcamp(3);
    const fetchJson = retryWhenThrottled(site.fetchJson, store, async (ms) => void waits.push(ms));

    await expect(fetchJson(REQUEST)).resolves.toEqual({ ok: true });
    expect(waits).toEqual([60_000, 120_000, 240_000]);
    expect(store.pace()).toBe(4); // doubled three times, capped at PACE_FACTOR_MAX
  });

  it('says when it will ask again, and clears it once it does', async () => {
    const site = bandcamp(1);
    const seen: (number | null)[] = [];
    const fetchJson = retryWhenThrottled(
      site.fetchJson,
      memoryStore(),
      async () => {},
      () => 1000,
      (retryAt) => void seen.push(retryAt),
    );
    await fetchJson(REQUEST);
    expect(seen).toEqual([61_000, null]);
  });

  it('gives up after the third back-off', async () => {
    const site = bandcamp(4);
    const fetchJson = retryWhenThrottled(site.fetchJson, memoryStore(), async () => {});
    await expect(fetchJson(REQUEST)).rejects.toThrow('HTTP 429');
    expect(site.calls()).toBe(4);
  });

  it('honours Retry-After', async () => {
    const waits: number[] = [];
    const site = bandcamp(1, () => new HttpError(429, REQUEST.url, '5'));
    const fetchJson = retryWhenThrottled(
      site.fetchJson,
      memoryStore(),
      async (ms) => void waits.push(ms),
      () => 0,
    );
    await fetchJson(REQUEST);
    expect(waits).toEqual([5000]);
  });

  it('passes other failures straight on', async () => {
    const site = bandcamp(1, () => new HttpError(404, REQUEST.url));
    const fetchJson = retryWhenThrottled(site.fetchJson, memoryStore(), async () => {});
    await expect(fetchJson(REQUEST)).rejects.toThrow('HTTP 404');
    expect(site.calls()).toBe(1);
  });
});

describe('syncFailure', () => {
  it('names what stopped the sync', () => {
    expect(syncFailure(new HttpError(429, REQUEST.url))).toBe('throttled');
    expect(syncFailure(new NetworkError(REQUEST.url, 'offline'))).toBe('offline');
    expect(syncFailure(new HttpError(404, REQUEST.url))).toBe('other');
    expect(syncFailure(new Error('db'))).toBe('other');
  });
});
