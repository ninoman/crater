// Shapes of scanner state, shared by the worker and the UI.

import type { ItemKey } from '../bandcamp';

/** How far the scan of one release's supporters has got. Broadcast as fans finish. */
export interface ScanProgress {
  releaseKey: ItemKey;
  /** Supporters whose scan has ended, whether listed or found in other scans. */
  scanned: number;
  /** Supporters listed so far, up to the per-release cap, plus scanned owners not on that list. */
  total: number;
  /** False until the release page itself has been fetched, so 0 / 0 means "not started". */
  listed: boolean;
}

/** A release in a stack, as the scanner reads it: no stacks table needed (decisions §36). */
export interface StackRelease {
  itemKey: ItemKey;
  url: string;
}

/** One stack release's read: `unreadable` is a custom-domain release with no known seller. */
export type StackReleaseRead = 'ready' | 'reading' | 'unread' | 'unreadable';

/** How far a stack's read has got (decisions §36). The three counts add up to its releases. */
export interface StackReadStatus {
  /** Each release's read, for its status mark. */
  releases: Record<ItemKey, StackReleaseRead>;
  /** Supporter list read in the last 7 days, and nothing of the stack's left to read for it. */
  ready: number;
  /** Its list or its top supporters are queued. */
  reading: number;
  /** Not read yet, a stale list, or a custom-domain release with no known seller. */
  unread: number;
  /** Stacks reading or waiting ahead of this one; 0 once it reads. */
  ahead: number;
  /** Its buyers still queued for a read: progress inside its reading releases. */
  buyersLeft: number;
  /** It has reading to do, and today's request budget is spent. */
  waitingForBudget: boolean;
}

/** Why the scanner isn't sending requests right now. `until` is ms since epoch. */
export type ScannerPause =
  | { reason: 'manual' }
  | { reason: 'backup' }
  | { reason: 'backoff'; until: number }
  /** A request got no answer: retried at `until`, with the same back-off as Bandcamp pushing back. */
  | { reason: 'offline'; until: number }
  | { reason: 'budget'; until: number };

export interface ScannerStatus {
  queued: { release: number; fan: number };
  /** Fans whose scan has ended, whatever the outcome. With `queued.fan`, the queue's progress. */
  fansScanned: number;
  /** Releases you own whose supporters have been listed, out of all you own (one per matchKey). */
  ownReleases: { scanned: number; total: number };
  requestsToday: number;
  dailyBudget: number;
  /** The adaptive pace: the configured wait is multiplied by this. Below 1 is faster. */
  paceFactor: number;
  pause: ScannerPause | null;
  /** The browser's own guess at a network connection, as the worker sees it. */
  online: boolean;
  lastError: string | null;
  /** Set while Bandcamp data fails to parse: Crater needs an update. */
  parserError: string | null;
  /** "Try again" put the failed job back in the queue, and it hasn't run yet. */
  parserRetrying: boolean;
}
