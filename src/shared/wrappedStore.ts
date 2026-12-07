// The Wrapped flag and promotion state in chrome.storage.local, so every page, the popup and the
// worker agree (decisions §44).

import {
  flagFromSearch,
  promoFor,
  type WrappedPromo,
  type WrappedSeason,
  wrappedSeason,
} from './wrappedEntry';

export const WRAPPED_FLAG_KEY = 'wrappedFlag';
/** Set by the worker once your first full sync has finished; the ways in wait for it (decisions §51). */
export const WRAPPED_SYNCED_KEY = 'wrappedFirstSyncDone';
export const WRAPPED_PROMO_KEY = 'wrappedPromo';
/** Whether the cover-art permission was asked for, and the answer, so it's asked only once. */
export const WRAPPED_ART_KEY = 'wrappedArtPermission';

export type ArtPermissionOutcome = 'granted' | 'declined';

/** Records `?wrapped=1` or `?wrapped=0` from a page's URL. Other URLs change nothing. */
export async function syncWrappedFlag(search: string): Promise<void> {
  const flag = flagFromSearch(search);
  if (flag !== null) await chrome.storage.local.set({ [WRAPPED_FLAG_KEY]: flag });
}

export async function isWrappedEnabled(): Promise<boolean> {
  const stored = await chrome.storage.local.get(WRAPPED_FLAG_KEY);
  return stored[WRAPPED_FLAG_KEY] === true;
}

function isPromo(value: unknown): value is WrappedPromo {
  return (
    typeof value === 'object' && value !== null && typeof Reflect.get(value, 'year') === 'number'
  );
}

export interface WrappedEntry {
  season: WrappedSeason;
  promo: WrappedPromo;
}

/** This season's entry state, or null when Wrapped is off, out of season or the first sync is unfinished. */
export async function loadWrappedEntry(now = new Date()): Promise<WrappedEntry | null> {
  const season = wrappedSeason(now);
  if (!season) return null;
  const stored = await chrome.storage.local.get([
    WRAPPED_FLAG_KEY,
    WRAPPED_PROMO_KEY,
    WRAPPED_SYNCED_KEY,
  ]);
  if (stored[WRAPPED_FLAG_KEY] !== true || stored[WRAPPED_SYNCED_KEY] !== true) return null;
  const saved: unknown = stored[WRAPPED_PROMO_KEY];
  return { season, promo: promoFor(isPromo(saved) ? saved : null, season.year) };
}

/** Applies `change` to this season's promotion state. Does nothing when Wrapped is off. */
export async function updateWrappedPromo(
  change: (promo: WrappedPromo) => WrappedPromo,
): Promise<void> {
  const entry = await loadWrappedEntry();
  if (entry) await chrome.storage.local.set({ [WRAPPED_PROMO_KEY]: change(entry.promo) });
}

/** Out of season, everything Wrapped kept goes, past years included (decisions §44). */
export async function forgetWrapped(): Promise<void> {
  await chrome.storage.local.remove([WRAPPED_PROMO_KEY, WRAPPED_ART_KEY]);
}
