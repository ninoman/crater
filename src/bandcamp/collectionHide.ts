// Hiding an entry from your collection, the way its "hide album" link on your own fan page does
// (decisions §33).

import type { FetchJson } from './collection';
import { parseItemKey } from './keys';
import { type OwnerPost, postWithOwnerCrumb } from './ownerPost';
import type { FetchText } from './release';
import { hideCollectionItemRequest } from './requests';
import type { ItemKey } from './types';

const ENDPOINT = 'api/collectionowner/1/hide_unhide_item';

/**
 * Hides the release from your collection, or brings it back (decisions §35). `itemId` is
 * Bandcamp's entry id (decisions §29).
 */
export function hideCollectionItem(
  fetchers: { fetchText: FetchText; fetchJson: FetchJson },
  hide: { username: string; fanId: number; itemKey: ItemKey; itemId: number; hidden: boolean },
): Promise<OwnerPost> {
  const itemType = parseItemKey(hide.itemKey).type === 'a' ? 'album' : 'track';
  const action = hide.hidden ? 'hide' : 'unhide';
  return postWithOwnerCrumb(fetchers, hide.username, ENDPOINT, (crumb) =>
    hideCollectionItemRequest({ fanId: hide.fanId, itemType, itemId: hide.itemId, action, crumb }),
  );
}
