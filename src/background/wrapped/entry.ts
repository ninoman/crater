// The worker's side of the ways into Wrapped (decisions §44): it opens the story's page and drops
// what Wrapped kept once the season is over.

import { getMe, db } from '../../db';
import { WRAPPED_PAGE, wrappedSeason } from '../../shared/wrappedEntry';
import {
  forgetWrapped,
  loadWrappedEntry,
  updateWrappedPromo,
  WRAPPED_SYNCED_KEY,
} from '../../shared/wrappedStore';

/** Opens the story in a new tab. The first open ends every promotion for the season. */
export async function openWrapped(): Promise<null> {
  if (!(await loadWrappedEntry())) throw new Error('Wrapped is not available');
  await chrome.tabs.create({ url: chrome.runtime.getURL(WRAPPED_PAGE) });
  await updateWrappedPromo((promo) =>
    promo.viewedAt === null ? { ...promo, viewedAt: Date.now() } : promo,
  );
  return null;
}

/** Out of season, forgets what Wrapped kept (decisions §44). Runs on wake-up and daily. */
export async function forgetWrappedOutOfSeason(): Promise<void> {
  if (wrappedSeason(new Date())) return;
  await forgetWrapped().catch((error: unknown) =>
    console.warn('crater: could not forget Wrapped data', error),
  );
}

/**
 * Tells the pages your first full sync has finished (decisions §51). Runs after every sync and on
 * wake-up, so people who synced before this rule existed get the ways in too. Once set it stays.
 */
export async function publishFirstSyncDone(): Promise<void> {
  if ((await getMe(db))?.syncedAt == null) return;
  await chrome.storage.local.set({ [WRAPPED_SYNCED_KEY]: true });
}
