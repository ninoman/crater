// What the Wrapped page shows while your first sync is still running (decisions §52).

import type { SyncFailure } from './sync';

/** The two long parts of a first sync, in the order they run. */
export type WaitPart = 'collection' | 'purchases';

/** The list being read right now: every step shows a count that moves. */
export interface Reading {
  list: 'purchases' | 'collection' | 'wishlist' | 'following';
  read: number;
  /** About how many there are, when known: your collection's size for purchases and collection. */
  expected: number | null;
}

export interface WaitStep {
  part: WaitPart;
  status: 'done' | 'now' | 'next';
}

export type WrappedWait =
  /** Your first full sync has finished: the story can be built. */
  | { state: 'ready' }
  /** Crater doesn't know who you are yet. */
  | { state: 'signed-out' }
  | { state: 'failed'; cause: SyncFailure }
  | {
      state: 'syncing';
      steps: WaitStep[];
      /** Null once the lists are read and the story is being put together. */
      reading: Reading | null;
      /** Time left until the story is ready, back-off included, or null before there's enough to tell. */
      etaMs: number | null;
      /** While Bandcamp has asked us to back off: time until the sync asks again. */
      retryInMs: number | null;
      /** Bandcamp pushed back, or nothing moved for a while. */
      slowed: boolean;
    };
