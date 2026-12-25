import { useEffect } from 'react';
import {
  type FanItemCard,
  onFanCardHeart,
  readFanItemCard,
  saveCardHeartOnBandcamp,
  showCardWishlisted,
} from '../bandcamp';
import { sendMessage } from '../shared/messages';

/** Throws when Bandcamp didn't take the change. */
async function save(item: FanItemCard, wishlisted: boolean): Promise<void> {
  // First, since only this knows a track's album, and an item already saved is left as it is.
  if (wishlisted) await sendMessage('markCardWishlisted', { card: item });
  const { status } = await sendMessage('setWishlisted', {
    url: item.url,
    release: { itemKey: item.itemKey, albumKey: null },
    wishlisted,
    source: 'fan-page',
  });
  if (status !== 'done') throw new Error(status);
}

/**
 * Saves the hearts on someone's item cards through the worker, which reads a fresh crumb for each
 * change (decisions §69). The card shows it at once, which `useFanCardTagPrompt` picks up. What
 * the worker can't save goes to Bandcamp's own handler.
 */
export function useFanCardHearts(doc: Document): void {
  useEffect(() => {
    // One at a time, so a quick add and removal reach Bandcamp in order.
    let last: Promise<void> = Promise.resolve();
    return onFanCardHeart(doc, (card, wishlisted) => {
      const item = readFanItemCard(card)?.item;
      showCardWishlisted(card, wishlisted);
      last = last
        .then(() => {
          if (!item) throw new Error('unreadable card');
          return save(item, wishlisted);
        })
        .catch((error: unknown) => {
          console.warn('crater: could not change your wishlist, asking Bandcamp', error);
          saveCardHeartOnBandcamp(card, wishlisted);
        });
    });
  }, [doc]);
}
