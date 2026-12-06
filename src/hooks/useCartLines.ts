// The cart buttons on a list's rows: add the digital release to your Bandcamp cart, or take it
// out. Optimistic: the button shows the change at once and goes back if Bandcamp refuses. A
// release with nothing to pay opens its page instead.

import { useCallback, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import type { ListActionSource } from '../shared/listActionSource';
import { sendMessage } from '../shared/messages';
import type { CartLine } from '../ui';

export interface CartLines {
  line: (itemKey: ItemKey) => CartLine;
  toggle: (itemKey: ItemKey, url: string) => void;
}

/** Lines start out of the cart: lists leave out what's already in it. */
const OUT: CartLine = { inCart: false, status: 'idle' };
const IN: CartLine = { inCart: true, status: 'idle' };

/** How long the "sold only with its album" message stays beside the button. */
const ALBUM_ONLY_NOTE_MS = 5000;

/**
 * `source`: the list the buttons are on. `inCart`: what's in your cart already, where the page
 * says so (a release page's own cart).
 */
export function useCartLines(source: ListActionSource, inCart: readonly ItemKey[] = []): CartLines {
  const [lines, setLines] = useState<ReadonlyMap<ItemKey, CartLine>>(new Map());

  const setLine = useCallback((key: ItemKey, line: CartLine) => {
    setLines((current) => new Map(current).set(key, line));
  }, []);

  // What you've changed here wins over the page's cart, which can arrive after the first render.
  const line = useCallback(
    (key: ItemKey) => lines.get(key) ?? (inCart.includes(key) ? IN : OUT),
    [lines, inCart],
  );

  const toggle = useCallback(
    (itemKey: ItemKey, url: string) => {
      const { inCart: wasIn, status } = line(itemKey);
      if (status === 'saving') return;
      setLine(itemKey, { inCart: !wasIn, status: 'saving' });
      sendMessage('setInCart', { url, itemKey, inCart: !wasIn, source }).then(
        (change) => {
          if (change.status === 'done') {
            setLine(itemKey, { inCart: !wasIn, status: 'idle' });
            return;
          }
          if (change.status === 'albumOnly') {
            setLine(itemKey, { inCart: false, status: 'albumOnly' });
            setTimeout(() => setLine(itemKey, OUT), ALBUM_ONLY_NOTE_MS);
            return;
          }
          setLine(itemKey, OUT);
          window.open(change.url, '_blank', 'noopener');
        },
        (error: unknown) => {
          console.warn('crater: could not change your cart', error);
          setLine(itemKey, { inCart: wasIn, status: 'error' });
        },
      );
    },
    [line, setLine, source],
  );

  return { line, toggle };
}
