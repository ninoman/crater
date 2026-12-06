// The worker's side of the ways into Wrapped (decisions §44): it opens the story's page and keeps
// the toolbar badge in step with the promotion state.

import { popupEntry, WRAPPED_PAGE, wrappedSeason } from '../../shared/wrappedEntry';
import {
  forgetWrapped,
  loadWrappedEntry,
  updateWrappedPromo,
  WRAPPED_FLAG_KEY,
  WRAPPED_PROMO_KEY,
} from '../../shared/wrappedStore';

/** Crater's accent (--dh-color-accent); the badge can't read CSS tokens. */
const BADGE_COLOR = '#1da0c3';

/** Opens the story in a new tab. The first open ends every promotion for the season. */
export async function openWrapped(): Promise<null> {
  if (!(await loadWrappedEntry())) throw new Error('Wrapped is not available');
  await chrome.tabs.create({ url: chrome.runtime.getURL(WRAPPED_PAGE) });
  await updateWrappedPromo((promo) =>
    promo.viewedAt === null ? { ...promo, viewedAt: Date.now() } : promo,
  );
  return null;
}

async function setBadge(): Promise<void> {
  const entry = await loadWrappedEntry();
  if (!wrappedSeason(new Date())) await forgetWrapped();
  const text = entry && popupEntry(entry.promo).promoted ? 'NEW' : '';
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  await chrome.action.setBadgeText({ text });
}

/** Sets the badge from the stored state; out of season it also forgets what Wrapped kept. */
export async function refreshWrappedBadge(): Promise<void> {
  await setBadge().catch((error: unknown) =>
    console.warn('crater: could not update the Wrapped badge', error),
  );
}

/** Re-checks the badge whenever the flag or the promotion state changes, from any page. */
export function watchWrappedBadge(): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !(WRAPPED_FLAG_KEY in changes || WRAPPED_PROMO_KEY in changes)) return;
    void refreshWrappedBadge();
  });
}
