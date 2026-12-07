// Your own sync, pushed back by Bandcamp, waits and asks again instead of failing (decisions §52):
// the same back-off the scanner uses, and the shared pace slows down for both.

import type { FetchJson } from '../bandcamp';
import type { SyncFailure } from '../shared/sync';
import { backoffDelayMs } from './scanner/backoff';
import { classifyFailure } from './scanner/outcome';
import { paceAfterThrottle } from './scanner/pace';
import type { ScannerStore } from './scanner/state';

/** What stopped a sync, for the words the Wrapped page shows. */
export function syncFailure(error: unknown): SyncFailure {
  const { kind } = classifyFailure(error, Date.now());
  return kind === 'throttled' ? 'throttled' : kind === 'network' ? 'offline' : 'other';
}

/** 1 + 2 + 4 minutes of waiting, then the sync fails as before. */
const MAX_THROTTLED_RETRIES = 3;

export function retryWhenThrottled(
  fetchJson: FetchJson,
  store: ScannerStore,
  sleep: (ms: number) => Promise<void>,
  now: () => number = Date.now,
  onWait: (retryAt: number | null) => void = () => {},
): FetchJson {
  return async (request) => {
    for (let failures = 1; ; failures++) {
      try {
        return await fetchJson(request);
      } catch (error) {
        const failure = classifyFailure(error, now());
        if (failure.kind !== 'throttled' || failures > MAX_THROTTLED_RETRIES) throw error;
        const { pace } = await store.load();
        await store.save({ pace: paceAfterThrottle(pace) });
        console.warn(`crater: own sync throttled, retrying (${String(error)})`);
        const delayMs = backoffDelayMs(failures, failure.retryAfterMs);
        onWait(now() + delayMs);
        await sleep(delayMs).finally(() => onWait(null));
      }
    }
  };
}
