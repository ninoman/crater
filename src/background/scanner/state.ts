// The scanner's own state: back-off, budget, pace and lock. Kept in chrome.storage.local
// so a pause survives the worker being killed and the browser restarting.

import type { ScannerPause } from '../../shared/scan';
import type { Backoff } from './backoff';
import { budgetExhausted, nextLocalMidnight, type Budget } from './budget';
import type { Lock } from './lock';
import { INITIAL_PACE, type AdaptivePace } from './pace';
import type { ParserFailures } from './parserHealth';

export interface ScannerState {
  backoff: Backoff | null;
  /** The back-off came from a request that got no answer, so it's us that are offline. */
  offline: boolean;
  /** Requests in a row that got no answer. Reset by any success. */
  networkFailures: number;
  budget: Budget | null;
  lastRequestAt: number | null;
  pace: AdaptivePace;
  lock: Lock | null;
  lastError: string | null;
  /** ParserErrors in a row, by kind. A kind's run ends when a job of that kind parses. */
  parserFailures: ParserFailures;
  /** Paused from the popup. Stays paused until resumed there. */
  paused: boolean;
  /** A database export or import is running (D57). Its own flag, so it never touches your pause. */
  backingUp: boolean;
}

export const INITIAL_SCANNER_STATE: ScannerState = {
  backoff: null,
  offline: false,
  networkFailures: 0,
  budget: null,
  lastRequestAt: null,
  pace: INITIAL_PACE,
  lock: null,
  lastError: null,
  parserFailures: {},
  paused: false,
  backingUp: false,
};

export interface ScannerStore {
  load(): Promise<ScannerState>;
  /** Merges `patch` into the stored state and returns the result. */
  save(patch: Partial<ScannerState>): Promise<ScannerState>;
}

const STORAGE_KEY = 'scanner';

// Saves are load-merge-write, so overlapping ones would overwrite each other's fields.
let lastSave: Promise<unknown> = Promise.resolve();

export const chromeScannerStore: ScannerStore = {
  async load() {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    return {
      ...INITIAL_SCANNER_STATE,
      ...(stored[STORAGE_KEY] as Partial<ScannerState> | undefined),
    };
  },
  save(patch) {
    const run = async () => {
      const next = { ...(await this.load()), ...patch };
      await chrome.storage.local.set({ [STORAGE_KEY]: next });
      return next;
    };
    const saved = lastSave.then(run, run);
    lastSave = saved.catch(() => {});
    return saved;
  },
};

/**
 * Resuming is a fresh try, so a back-off from unanswered requests goes with it. One that Bandcamp
 * asked for stays: resuming can't skip Retry-After. `networkFailures` stays too, so if the try
 * fails it pauses again at once, instead of a run of failures using up jobs' retries.
 */
export function resumePatch(state: ScannerState): Partial<ScannerState> {
  return state.offline ? { paused: false, backoff: null, offline: false } : { paused: false };
}

/** Your own pause comes first. Back-off wins over the budget, since it's Bandcamp asking. */
export function pauseFor(
  state: ScannerState,
  dailyBudget: number,
  now: number,
): ScannerPause | null {
  if (state.paused) return { reason: 'manual' };
  if (state.backingUp) return { reason: 'backup' };
  if (state.backoff && state.backoff.until > now) {
    return { reason: state.offline ? 'offline' : 'backoff', until: state.backoff.until };
  }
  if (budgetExhausted(state.budget, dailyBudget, now)) {
    return { reason: 'budget', until: nextLocalMidnight(now) };
  }
  return null;
}
