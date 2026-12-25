// The player's heart pressing the one on a card of someone's profile (decisions §69). The card's
// change is then saved (useFanCardHearts) and tagged (useFanCardTagPrompt) like any other, only
// by the player.

import { type ItemKey, pressCardHeart } from '../bandcamp';

let pressed: { itemKey: ItemKey; anchor: HTMLElement } | null = null;

export function pressFanCardHeart(
  itemKey: ItemKey,
  wishlisted: boolean,
  anchor: HTMLElement,
): boolean {
  pressed = { itemKey, anchor };
  // The card's change is observed in a microtask, so before this.
  setTimeout(() => {
    pressed = null;
  });
  return pressCardHeart(document, itemKey, wishlisted);
}

/** The player's heart, while a change it made is being observed. */
export function heartPressedFrom(itemKey: ItemKey): HTMLElement | null {
  return pressed?.itemKey === itemKey ? pressed.anchor : null;
}
