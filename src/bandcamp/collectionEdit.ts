// Saving your note on a release and its favourite track, as the "Why do you love this album?"
// editor on your own fan page does (decisions §33).

import type { FetchJson } from './collection';
import { parseItemKey } from './keys';
import { type OwnerPost, postWithOwnerCrumb } from './ownerPost';
import type { FetchText } from './release';
import { editCollectionItemRequest } from './requests';
import type { ItemKey } from './types';

const ENDPOINT = 'api/collectionowner/1/edit_collection_item';

/** Bandcamp's editor refuses a longer note (its MAX_WHY_LENGTH). */
export const MAX_WHY_LENGTH = 500;

export interface CollectionEdit {
  username: string;
  fanId: number;
  itemKey: ItemKey;
  itemId: number;
  why: string;
  /** The album track you picked; null leaves Bandcamp's choice. */
  favoriteTrackId: number | null;
}

export function editCollectionItem(
  fetchers: { fetchText: FetchText; fetchJson: FetchJson },
  edit: CollectionEdit,
): Promise<OwnerPost> {
  return postWithOwnerCrumb(fetchers, edit.username, ENDPOINT, (crumb) =>
    editCollectionItemRequest({
      fanId: edit.fanId,
      itemType: parseItemKey(edit.itemKey).type,
      itemId: edit.itemId,
      why: edit.why,
      favoriteTrackId: edit.favoriteTrackId,
      crumb,
    }),
  );
}
