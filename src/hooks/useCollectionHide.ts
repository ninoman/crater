import { useCallback, useMemo, useRef, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import type { ListedItem } from '../shared/itemList';
import { sendMessage } from '../shared/messages';
import { notifyFollowingChanged } from './followingChanges';

const SIGNED_OUT =
  'Bandcamp didn’t give Crater a session to hide with. Check you’re logged in, then try again.';

export interface CollectionHide {
  /** The list without the releases you hid. */
  items: readonly ListedItem[];
  hide: (item: ListedItem) => void;
}

/**
 * Takes a release off the list at once and hides it from your collection on Bandcamp
 * (decisions §32). A failed hide puts it back and says why.
 */
export function useCollectionHide(
  items: readonly ListedItem[],
  onError: (message: string) => void,
): CollectionHide {
  const [hidden, setHidden] = useState<ReadonlySet<ItemKey>>(new Set());
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const hide = useCallback(async (item: ListedItem) => {
    const name = `${item.artist} – ${item.title}`;
    setHidden((keys) => new Set(keys).add(item.itemKey));
    const putBack = (message: string) => {
      setHidden((keys) => {
        const next = new Set(keys);
        next.delete(item.itemKey);
        return next;
      });
      onErrorRef.current(message);
    };
    try {
      const result = await sendMessage('hideFromCollection', { itemKey: item.itemKey });
      if (result.status === 'done') notifyFollowingChanged();
      else putBack(SIGNED_OUT);
    } catch {
      putBack(`Bandcamp didn’t hide ${name}. Try again.`);
    }
  }, []);

  const shown = useMemo(
    () => (hidden.size === 0 ? items : items.filter((item) => !hidden.has(item.itemKey))),
    [items, hidden],
  );
  return { items: shown, hide };
}
