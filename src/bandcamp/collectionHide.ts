// Hiding an entry from your collection, the way its "hide album" link on your own fan page does
// (decisions §32).

import type { FetchJson } from './collection';
import { BandcampApiError } from './errors';
import { readDataAttribute } from './html';
import { parseItemKey } from './keys';
import type { FetchText } from './release';
import { hideCollectionItemRequest, signedInFanPageRequest } from './requests';
import { rawCrumbs, rawHideItemResponse } from './schemas';
import type { ItemKey } from './types';
import { validate } from './validate';

const ENDPOINT = 'api/collectionowner/1/hide_unhide_item';

/** Bandcamp's own script retries an expired crumb twice, with the one the answer hands back. */
const CRUMB_RETRIES = 2;

/** The hide crumb on a signed-in fan page, or null when the page has none (signed out). */
export function parseHideCrumb(html: string): string | null {
  const json = readDataAttribute(html, 'crumbs');
  if (json === null) return null;
  return validate(rawCrumbs, json, 'data-crumbs')[ENDPOINT] ?? null;
}

export type CollectionHide = { status: 'done' } | { status: 'signed-out' };

/**
 * Reads your fan page signed in for its crumb, then hides the release from your collection.
 * `itemId` is Bandcamp's entry id, the one the reorder sends (decisions §29).
 */
export async function hideCollectionItem(
  fetchers: { fetchText: FetchText; fetchJson: FetchJson },
  hide: { username: string; fanId: number; itemKey: ItemKey; itemId: number },
): Promise<CollectionHide> {
  const itemType = parseItemKey(hide.itemKey).type === 'a' ? 'album' : 'track';
  let crumb = parseHideCrumb(await fetchers.fetchText(signedInFanPageRequest(hide.username)));
  for (let attempt = 0; crumb !== null; attempt++) {
    const json = await fetchers.fetchJson(
      hideCollectionItemRequest({ fanId: hide.fanId, itemType, itemId: hide.itemId, crumb }),
    );
    const response = validate(rawHideItemResponse, json, ENDPOINT);
    if (response.ok === true) return { status: 'done' };
    if (response.error !== 'invalid_crumb' || !response.crumb || attempt >= CRUMB_RETRIES) {
      throw new BandcampApiError(ENDPOINT);
    }
    crumb = response.crumb;
  }
  return { status: 'signed-out' };
}
