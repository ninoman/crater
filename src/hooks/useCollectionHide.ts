import { useCallback, useMemo, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import type { ListedItem } from '../shared/itemList';
import { sendMessage } from '../shared/messages';
import { notifyFollowingChanged } from './followingChanges';
import type { ListItemsView } from './useListItems';

const SIGNED_OUT =
  'Bandcamp didn’t give Crater a session to do that with. Check you’re logged in, then try again.';

/** A release you hid or unhid, and which way, keyed by release. */
type Moves = ReadonlyMap<ItemKey, { item: ListedItem; hidden: boolean }>;

/**
 * `items` with the moves applied: releases moved off it gone, releases moved onto it on top.
 * A move stays until the next one of the same release, so it holds after the refetch too.
 */
export function withMoves(
  items: readonly ListedItem[],
  moves: Moves,
  hiddenList: boolean,
): readonly ListedItem[] {
  if (moves.size === 0) return items;
  const kept = items.filter((item) => moves.get(item.itemKey)?.hidden !== !hiddenList);
  const present = new Set(kept.map((item) => item.itemKey));
  const added = [...moves.values()].flatMap(({ item, hidden }) =>
    hidden === hiddenList && !present.has(item.itemKey) ? [item] : [],
  );
  return added.length === 0 && kept.length === items.length ? items : [...added, ...kept];
}

function applied(view: ListItemsView, moves: Moves, hiddenList: boolean): ListItemsView {
  return view.state === 'ready'
    ? { state: 'ready', data: withMoves(view.data, moves, hiddenList) }
    : view;
}

export interface CollectionHide {
  collection: ListItemsView;
  hidden: ListItemsView;
  /** Moves the release at once; resolves to why Bandcamp refused, after putting it back. */
  setHidden: (item: ListedItem, hidden: boolean) => Promise<string | null>;
}

/**
 * Hides a release from your collection on Bandcamp, or unhides it, moving it between the two
 * lists at once, counts and all (decisions §32, §34). A failure moves it back.
 */
export function useCollectionHide(
  collection: ListItemsView,
  hidden: ListItemsView,
): CollectionHide {
  const [moves, setMoves] = useState<Moves>(new Map());

  const setHidden = useCallback(async (item: ListedItem, hide: boolean) => {
    const edit = (change: (next: Map<ItemKey, { item: ListedItem; hidden: boolean }>) => void) =>
      setMoves((current) => {
        const next = new Map(current);
        change(next);
        return next;
      });
    edit((next) => next.set(item.itemKey, { item, hidden: hide }));
    const putBack = (message: string) => {
      edit((next) => next.set(item.itemKey, { item, hidden: !hide }));
      return message;
    };
    try {
      const result = await sendMessage('setCollectionHidden', {
        itemKey: item.itemKey,
        hidden: hide,
      });
      if (result.status !== 'done') return putBack(SIGNED_OUT);
      notifyFollowingChanged();
      return null;
    } catch {
      const name = `${item.artist} – ${item.title}`;
      return putBack(`Bandcamp didn’t ${hide ? 'hide' : 'unhide'} ${name}. Try again.`);
    }
  }, []);

  return useMemo(
    () => ({
      collection: applied(collection, moves, false),
      hidden: applied(hidden, moves, true),
      setHidden,
    }),
    [collection, hidden, moves, setHidden],
  );
}
