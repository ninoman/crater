// Shapes of stacks (decisions §36), shared by the worker and the Stack tab.

import type { ItemKey } from '../bandcamp';
import type { StackMode } from '../db';
import type { AlsoBoughtRow } from './alsoBought';
import type { StackReadStatus, StackReleaseRead } from './scan';

export type { StackMode };

/** A stack in the picker. A tag stack's name and releases come from its tag. */
export type StackSummary = {
  id: number;
  name: string;
  releases: number;
  mode: StackMode;
  openedAt: number;
  updatedAt: number;
  /** How far its read has got, for the picker's "reading 40%" / "queued behind 2". */
  status: StackReadStatus;
} & (
  | {
      kind: 'own';
      /** Unopened for 30 days: sinks in the picker. */
      stale: boolean;
    }
  | { kind: 'tag'; tagId: number }
);

/** One of the stack's own releases, with its status mark. */
export interface StackReleaseView {
  itemKey: ItemKey;
  title: string;
  artist: string;
  url: string;
  coverUrl: string | null;
  read: StackReleaseRead;
  /** Read, but agrees with almost none of the picks: "counts little". */
  thin: boolean;
  /** Left out of the scoring: a large tag stack scores only releases already read. */
  skipped: boolean;
  /** Read, and Bandcamp lists no buyers: left out of M. */
  noBuyers: boolean;
}

/** A pick: the release-row shape with "via N of M · K buyers" and the agreeing releases' covers. */
export type StackPickRow = Omit<AlsoBoughtRow, 'reason'> & {
  /** N: releases that agree. M is the result's `counted`. */
  agreeing: number;
  /** Covers of the agreeing releases, in stack order. */
  viaCovers: (string | null)[];
  /** Distinct buyers of the stack's releases who own it. */
  buyers: number;
};

export interface StackPicksResult {
  stackId: number;
  name: string;
  kind: 'own' | 'tag';
  mode: StackMode;
  releases: StackReleaseView[];
  /** M: releases with read buyers. */
  counted: number;
  rows: StackPickRow[];
  /** Lately only: "from 6 of 312 buyers". */
  lately: { countingBuyers: number; totalBuyers: number } | null;
  status: StackReadStatus;
  /** No rows, but some would show if what you own, hid or have in your cart weren't left out. */
  everythingFiltered: boolean;
}

/** chrome.storage keys of the Stack tab's cache (hooks/stackCache.ts); dropped with the data. */
export const STACK_PICKS_CACHE_KEY = 'lastStackPicks';
export const STACK_LIST_CACHE_KEY = 'lastStacks';

/** Stacks with a read you started that no page has seen reading yet (decisions §59). */
export const STACKS_ARMED_KEY = 'stacksArmed';

/** Still reading, queued, or held by the budget: its picks will change. */
export function isReading(status: StackReadStatus): boolean {
  return status.reading > 0 || status.ahead > 0 || status.waitingForBudget;
}
