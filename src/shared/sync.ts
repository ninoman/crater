// Shapes of "my collection" sync state, shared by the worker and the UI.

/** full: page everything and drop removed items. incremental: stop at already-known items. */
export type SyncMode = 'full' | 'incremental';

export type SyncFailure = 'throttled' | 'offline' | 'other';

/**
 * What a running sync is doing: four fetches (syncMe), then queuing your releases to scan.
 * Purchases runs last, or first while the Wrapped page waits for it (decisions §52).
 */
export type SyncStep = 'wishlist' | 'following' | 'collection' | 'purchases' | 'seeding';

export interface SyncingActivity {
  state: 'syncing';
  mode: SyncMode;
  step: SyncStep;
  /** Every step started so far, in order. */
  steps: SyncStep[];
  /** Wishlist and collection items together. */
  itemsFetched: number;
  /** Collection items alone. */
  collectionFetched: number;
  followingFetched: number;
  purchasesFetched: number;
  /** While Bandcamp has asked us to back off: when the sync asks again (ms since epoch). */
  retryAt?: number;
}

export type SyncActivity =
  | { state: 'idle' }
  | SyncingActivity
  /** `cause`: Bandcamp kept pushing back after the back-offs, no connection, or anything else. */
  | { state: 'error'; message: string; cause: SyncFailure };

export type SyncStatus =
  | { state: 'logged-out' }
  | {
      state: 'known';
      username: string;
      owned: number;
      wishlisted: number;
      followed: number;
      /** ms since epoch of the last completed sync, or null if none has finished. */
      syncedAt: number | null;
      activity: SyncActivity;
    };
