// Number, money and date wording for the slides, in the browser's locale.

import type { BuyCount, Money } from '../shared/wrapped';

const numbers = new Intl.NumberFormat();
export const formatCount = (n: number) => numbers.format(n);

export const formatMoney = (money: Money) => (n: number) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: money.currency,
    maximumFractionDigits: 0,
  }).format(n);

/** Bandcamp's genre names are lowercase; slides set them as names. */
export const genreName = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

export const formatShare = (share: number) => `${Math.round(share * 100)}%`;

export const totalBuys = (buys: BuyCount) => buys.albums + buys.tracks;

export const plural = (n: number, one: string, many: string) =>
  `${formatCount(n)} ${n === 1 ? one : many}`;

/** "4 releases · 2 tracks", leaving out a zero part. */
export const backedCounts = ({ releases, tracks }: { releases: number; tracks: number }) =>
  [
    releases > 0 && plural(releases, 'release', 'releases'),
    tracks > 0 && plural(tracks, 'track', 'tracks'),
  ]
    .filter(Boolean)
    .join(' · ');

export const monthName = (month: number, width: 'narrow' | 'short' | 'long' = 'long') =>
  new Intl.DateTimeFormat(undefined, { month: width, timeZone: 'UTC' }).format(
    Date.UTC(2000, month, 1),
  );

export const formatMonthYear = (time: number) =>
  new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    time,
  );

/** A YYYY-MM-DD date as "6 March", without time-zone drift. */
export const formatDay = (date: string) =>
  new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** "DE" → 🇩🇪, from the regional-indicator letters. */
export const flag = (code: string) =>
  String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));

/** "€" for EUR, "kr" for SEK: the short symbol in the browser's locale, else the code. */
export const currencySymbol = (currency: string) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0)
    .find((part) => part.type === 'currency')?.value ?? currency;

/** Time left, said loosely: whole minutes, then "about a minute", then "almost there". */
/** A countdown such as "1:42". */
export function formatCountdown(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function formatWait(ms: number): string {
  if (ms < 45_000) return 'almost there';
  if (ms < 90_000) return 'about a minute';
  return `about ${Math.round(ms / 60_000)} min`;
}
