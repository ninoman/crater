// Hiding an entry from your collection, the way its "hide album" link on your own fan page does
// (decisions §32).

import type { FetchJson } from './collection';
import { parseItemKey } from './keys';
import { type OwnerPost, parseOwnerCrumb, postWithOwnerCrumb } from './ownerPost';
import type { FetchText } from './release';
import { hideCollectionItemRequest } from './requests';
import type { ItemKey } from './types';

const ENDPOINT = 'api/collectionowner/1/hide_unhide_item';

/** The hide crumb on a signed-in fan page, or null when the page has none (signed out). */
export function parseHideCrumb(html: string): string | null {
  return parseOwnerCrumb(html, ENDPOINT);
}

export type CollectionHide = OwnerPost;

/**
 * Hides the release from your collection, or brings it back (decisions §34). `itemId` is
 * Bandcamp's entry id (decisions §29).
 */
export function hideCollectionItem(
  fetchers: { fetchText: FetchText; fetchJson: FetchJson },
  hide: { username: string; fanId: number; itemKey: ItemKey; itemId: number; hidden: boolean },
): Promise<CollectionHide> {
  const itemType = parseItemKey(hide.itemKey).type === 'a' ? 'album' : 'track';
  const action = hide.hidden ? 'hide' : 'unhide';
  return postWithOwnerCrumb(fetchers, hide.username, ENDPOINT, (crumb) =>
    hideCollectionItemRequest({ fanId: hide.fanId, itemType, itemId: hide.itemId, action, crumb }),
  );
}
