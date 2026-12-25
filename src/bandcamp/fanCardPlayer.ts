// Plays and hearts the item cards on someone's fan page through Bandcamp's own controls (decisions §69).

import { readFanItemCard } from './fanItemCard';
import { FAN_PAGE_DOM as DOM } from './fanPageDom';
import { itemKey } from './keys';
import type { FanCardPlay, FanItemCard, ItemKey } from './types';

/** Set while `clickOnBandcamp` clicks, so the click isn't taken again. */
let handingOver = false;

/** Clicks one of Bandcamp's controls, for Bandcamp to handle. */
function clickOnBandcamp(control: HTMLElement | null): void {
  handingOver = true;
  try {
    control?.click();
  } finally {
    handingOver = false;
  }
}

/**
 * Calls `take` with the card whose play button was clicked, before Bandcamp sees the click, and
 * keeps the click from Bandcamp when it returns true. Bandcamp's handler sits above the grids, so
 * this covers every tab and cards loaded later, and Enter, which Bandcamp turns into a click.
 */
export function onFanCardPlay(doc: Document, take: (card: Element) => boolean): () => void {
  const onClick = (event: MouseEvent) => {
    if (handingOver || !(event.target instanceof Element)) return;
    const card = event.target.closest(DOM.itemPlay)?.closest(DOM.itemCard);
    if (!card || card.classList.contains(DOM.itemNotStreamable) || !take(card)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  doc.addEventListener('click', onClick, true);
  return () => doc.removeEventListener('click', onClick, true);
}

/** Plays the card in Bandcamp's own player. */
export function playOnBandcamp(card: Element): void {
  clickOnBandcamp(card.querySelector<HTMLElement>(DOM.itemPlay));
}

/**
 * Takes over the hearts on the cards: calls `take` with the card and whether it's to be
 * wishlisted, instead of Bandcamp's handler, which shows a "Network Error" on any page open for
 * over half an hour even though the change goes through (decisions §69).
 */
export function onFanCardHeart(
  doc: Document,
  take: (card: Element, wishlisted: boolean) => void,
): () => void {
  const onClick = (event: MouseEvent) => {
    if (handingOver || !(event.target instanceof Element)) return;
    // The filled heart's "»" links to your wishlist.
    if (event.target.closest('a[href]')) return;
    const heart = event.target.closest(`${DOM.itemHeartAdd}, ${DOM.itemHeartRemove}`);
    const card = heart?.closest(DOM.itemActions)?.closest(DOM.itemCard);
    if (!heart || !card) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    take(card, heart.matches(DOM.itemHeartAdd));
  };
  doc.addEventListener('click', onClick, true);
  return () => doc.removeEventListener('click', onClick, true);
}

/** Fills or empties the card's heart, as Bandcamp does on a click. */
export function showCardWishlisted(card: Element, wishlisted: boolean): void {
  const classes = card.querySelector(DOM.itemActions)?.classList;
  classes?.toggle(DOM.itemActionsOn, wishlisted);
  classes?.toggle(DOM.itemActionsOff, !wishlisted);
}

/** Has Bandcamp save what the card's heart shows, unless it no longer shows `wishlisted`. */
export function saveCardHeartOnBandcamp(card: Element, wishlisted: boolean): void {
  const actions = card.querySelector(DOM.itemActions);
  if (!actions?.classList.contains(wishlisted ? DOM.itemActionsOn : DOM.itemActionsOff)) return;
  clickOnBandcamp(actions.querySelector(wishlisted ? DOM.itemHeartAdd : DOM.itemHeartRemove));
}

/** Everything a play of the card needs; null when it lacks some of it. */
export function readFanCardPlay(
  card: Element,
): { item: FanItemCard; play: FanCardPlay; owned: boolean } | null {
  const item = readFanItemCard(card)?.item;
  if (!item) return null;
  const trackId = Number(card.getAttribute('data-trackid'));
  return {
    item,
    play: {
      itemKey: item.itemKey,
      bandId: item.bandId,
      startTrack: trackId > 0 ? itemKey('t', trackId) : null,
    },
    owned: card.querySelector(DOM.itemActions)?.classList.contains(DOM.itemActionsOwned) ?? false,
  };
}

/** Shows Bandcamp's pause or play icon on the card. */
export function showCardPlaying(card: Element, playing: boolean): void {
  // Checked first: this runs on every time update, and a class write is seen by page observers.
  if (card.classList.contains(DOM.itemPlaying) !== playing) {
    card.classList.toggle(DOM.itemPlaying, playing);
  }
}

function cardsWith(doc: Document, actionsClass: string): { card: Element; key: ItemKey }[] {
  return [
    ...doc.querySelectorAll(`${DOM.itemCard}:has(${DOM.itemActions}.${actionsClass})`),
  ].flatMap((card) => {
    const type = card.getAttribute('data-tralbumtype');
    const id = Number(card.getAttribute('data-tralbumid'));
    return (type === 'a' || type === 't') && id > 0 ? [{ card, key: itemKey(type, id) }] : [];
  });
}

/** The releases whose card on this page has a filled heart. */
export function wishlistedCardKeys(doc: Document): Set<ItemKey> {
  return new Set(cardsWith(doc, DOM.itemActionsOn).map(({ key }) => key));
}

/**
 * Clicks the heart on the release's card, as you would, so the card shows the change too. False
 * when no card here can make it.
 */
export function pressCardHeart(doc: Document, key: ItemKey, wishlisted: boolean): boolean {
  const cards = cardsWith(doc, wishlisted ? DOM.itemActionsOff : DOM.itemActionsOn).filter(
    (candidate) => candidate.key === key,
  );
  // A release can be in both tabs: the one you're looking at.
  const found = cards.find(({ card }) => card.checkVisibility()) ?? cards[0];
  const heart = found?.card.querySelector<HTMLElement>(
    `${DOM.itemActions} ${wishlisted ? DOM.itemHeartAdd : DOM.itemHeartRemove}`,
  );
  heart?.click();
  return heart != null;
}
