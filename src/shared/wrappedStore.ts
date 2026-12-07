// The Wrapped promotion state in chrome.storage.local, so every page, the popup and the
// worker agree (decisions §44).

import { promoFor, type WrappedPromo, type WrappedSeason, wrappedSeason } from './wrappedEntry';

export const WRAPPED_PROMO_KEY = 'wrappedPromo';
/** Whether the cover-art permission was asked for, and the answer, so it's asked only once. */
export const WRAPPED_ART_KEY = 'wrappedArtPermission';

export type ArtPermissionOutcome = 'granted' | 'declined';

function isPromo(value: unknown): value is WrappedPromo {
  return (
    typeof value === 'object' && value !== null && typeof Reflect.get(value, 'year') === 'number'
  );
}

export interface WrappedEntry {
  season: WrappedSeason;
  promo: WrappedPromo;
}

/** This season's entry state, or null out of season. */
export async function loadWrappedEntry(now = new Date()): Promise<WrappedEntry | null> {
  const season = wrappedSeason(now);
  if (!season) return null;
  const stored = await chrome.storage.local.get(WRAPPED_PROMO_KEY);
  const saved: unknown = stored[WRAPPED_PROMO_KEY];
  return { season, promo: promoFor(isPromo(saved) ? saved : null, season.year) };
}

/** Applies `change` to this season's promotion state. Does nothing out of season. */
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
