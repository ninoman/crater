import type { ItemKey } from '../bandcamp';
import type { ItemTags } from '../shared/itemList';
import { sendMessage } from '../shared/messages';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

/** Your tags on a release, or null when it's in neither your wishlist nor your collection. */
export type ItemTagsView = QueryView<ItemTags | null>;

/** The tags on one release you own or wishlisted, for the chips on its own page. */
export function useItemTags(itemKey: ItemKey): ItemTagsView {
  return useWorkerQuery(`item:${itemKey}`, () => sendMessage('getItemTags', { itemKey }), {
    followingChanges: true,
  }).view;
}
