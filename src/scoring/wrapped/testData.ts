// Synthetic Wrapped inputs for the scorer tests. Not imported by app code.

import { type WrappedContext, wrappedContext } from './context';
import type { WrappedInput, WrappedItem, WrappedPurchase } from './types';

export const YEAR = 2026;

/** Noon local time, so the local calendar day is the one named. */
export const on = (month: number, day: number, year = YEAR) =>
  new Date(year, month, day, 12).getTime();

/** 20:00 UTC: midday in Pacific time, for Bandcamp Friday dates. */
export const pacificNoon = (month: number, day: number, year = YEAR) =>
  Date.UTC(year, month, day, 20);

let next = 1;

export function item(fields: Partial<WrappedItem> = {}): WrappedItem {
  const id = next++;
  const itemKey = fields.itemKey ?? (`a${id}` as const);
  return {
    itemKey,
    matchKey: fields.matchKey ?? itemKey,
    title: `Release ${id}`,
    artist: `Artist ${id}`,
    bandId: 1000 + id,
    sellerIsLabel: false,
    label: null,
    url: `https://artist${id}.bandcamp.com/album/r${id}`,
    artId: null,
    tags: [],
    supporterCount: null,
    compilation: false,
    genre: null,
    addedAt: on(5, 1),
    ...fields,
  };
}

export function purchase(fields: Partial<WrappedPurchase> = {}): WrappedPurchase {
  return {
    itemKey: null,
    kind: 'album',
    paid: 10,
    currency: 'EUR',
    paidAt: on(5, 1),
    sellerBandId: 1,
    sellerName: 'Seller',
    refunded: 0,
    ...fields,
  };
}

export function input(fields: Partial<WrappedInput> = {}): WrappedInput {
  return {
    year: YEAR,
    now: on(11, 6),
    timeZone: 'Europe/Berlin',
    buys: [],
    wishlist: [],
    purchases: [],
    rates: { EUR: 1, USD: 0.9, GBP: 1.2 },
    otherBuyers: new Map(),
    crateMates: [],
    heard: [],
    crowd: { fans: 0, collections: 0 },
    follows: [],
    followReleases: [],
    ownTags: new Map(),
    ...fields,
  };
}

export const context = (fields: Partial<WrappedInput> = {}): WrappedContext =>
  wrappedContext(input(fields));

/** The shown draft, failing the test when the slide was hidden. */
export function shown<T extends { hidden?: unknown }>(scored: T): Exclude<T, { hidden: true }> {
  if (scored.hidden === true) throw new Error(`slide hidden: ${JSON.stringify(scored)}`);
  return scored as Exclude<T, { hidden: true }>;
}
