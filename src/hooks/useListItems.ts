import { useMemo, useRef } from 'react';
import { type ListedItem, type ListSource, sameListedItem } from '../shared/itemList';
import { sendMessage } from '../shared/messages';
import { reuseUnchanged } from './reuseUnchanged';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type ListItemsView = QueryView<readonly ListedItem[]>;

const byKey = (item: ListedItem) => item.itemKey;

/**
 * Your wishlist or collection with your tags, newest first. Refetches after any tag
 * change. Items that didn't change keep their object, so a refetch re-renders only the
 * cards that did.
 */
export function useListItems(source: ListSource): ListItemsView {
  const { view } = useWorkerQuery(`list:${source}`, () => sendMessage('listItems', { source }), {
    followingChanges: true,
  });
  const last = useRef<readonly ListedItem[]>([]);
  return useMemo(() => {
    if (view.state !== 'ready') return view;
    last.current = reuseUnchanged(last.current, view.data, byKey, sameListedItem);
    return { ...view, data: last.current };
  }, [view]);
}
