// When you last opened New from your follows and when we last notified you, in
// chrome.storage.local (decisions §23). Not in IndexedDB: clearing the data or importing a backup
// shouldn't make everything look new again.

export interface FollowsState {
  /** The latest opening of the tab. */
  lastVisitAt: number | null;
  /** The latest notification, so a release is announced once. */
  lastNotifiedAt: number | null;
}

export interface FollowsStore {
  load(): Promise<FollowsState>;
  save(patch: Partial<FollowsState>): Promise<FollowsState>;
}

// One key per field, so two overlapping saves of different fields can't overwrite each other.
const KEYS = {
  lastVisitAt: 'followsDigest.lastVisitAt',
  lastNotifiedAt: 'followsDigest.lastNotifiedAt',
} as const satisfies Record<keyof FollowsState, string>;
/** Both fields used to live in one object under this key; read as a fallback until a field is saved. */
const LEGACY_KEY = 'followsDigest';

export const chromeFollowsStore: FollowsStore = {
  async load() {
    const stored = await chrome.storage.local.get([LEGACY_KEY, ...Object.values(KEYS)]);
    const legacy = (stored[LEGACY_KEY] ?? {}) as Partial<FollowsState>;
    return {
      lastVisitAt: (stored[KEYS.lastVisitAt] ?? legacy.lastVisitAt ?? null) as number | null,
      lastNotifiedAt: (stored[KEYS.lastNotifiedAt] ?? legacy.lastNotifiedAt ?? null) as
        | number
        | null,
    };
  },
  async save(patch) {
    const fields = Object.fromEntries(
      (Object.keys(KEYS) as (keyof FollowsState)[])
        .filter((field) => patch[field] !== undefined)
        .map((field) => [KEYS[field], patch[field]]),
    );
    await chrome.storage.local.set(fields);
    return this.load();
  },
};
