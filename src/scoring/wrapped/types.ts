// What the Wrapped scorers read: plain rows the worker gathers in step 2. Hidden releases, artists
// and labels (decisions §22, §33, §35) are left out before they get here.

import type { ItemKey } from '../../bandcamp';
import type { HiddenSlide, ShownSlide, WrappedFan, WrappedRelease } from '../../shared/wrapped';

/** One of your collection or wishlist items, with what the slides need resolved. */
export interface WrappedItem {
  itemKey: ItemKey;
  matchKey: ItemKey;
  title: string;
  /** Bandcamp's artist line. */
  artist: string;
  /** Selling account. */
  bandId: number;
  /** The selling account is a label's (D22's `multiArtistSellers`). */
  sellerIsLabel: boolean;
  /** The label behind it: `labelId`/`label`, else the selling account when it's a label. */
  label: { id: number; name: string } | null;
  url: string;
  artId: number | null;
  /** Bandcamp's release tags, lowercased; empty until the release page was read. */
  tags: string[];
  supporterCount: number | null;
  compilation: boolean;
  /** Bandcamp's main genre name (`genre_id` mapped); null when unknown. */
  genre: string | null;
  /** Purchase time, or the time it was wishlisted. */
  addedAt: number;
}

/** One line of your Purchases page (`orderhistory`), as the Data session stores it. */
export interface WrappedPurchase {
  /** Null for gift cards and anything that isn't a release. */
  itemKey: ItemKey | null;
  kind: 'album' | 'track' | 'gift-card' | 'merch';
  /** What you paid in major units, extras included, shipping and tax not. */
  paid: number;
  currency: string;
  paidAt: number;
  sellerBandId: number;
  sellerName: string;
  /** Amount refunded, 0 when none. */
  refunded: number;
}

export interface WrappedCrateMate {
  fan: WrappedFan;
  /** D11's lately score, null when too thin. */
  lately: number | null;
  /** Their distinct releases (keyToNumber of matchKeys), with purchase times (0 when unknown). */
  matchIds: Float64Array;
  matchTimes: Float64Array;
}

export interface WrappedFollow {
  kind: 'fan' | 'band';
  id: number;
  name: string;
  location: string | null;
  followedAt: number;
}

/** A release by an account you follow (`bandReleases`). */
export interface WrappedFollowRelease {
  release: WrappedRelease;
  matchKey: ItemKey;
  bandId: number;
  releasedAt: number;
}

export interface WrappedHeard {
  matchKey: ItemKey;
  heardAt: number;
  source: 'preview' | 'bandcamp' | 'manual';
}

export interface WrappedInput {
  year: number;
  now: number;
  /** The browser's IANA time zone, for season names. */
  timeZone: string;
  /** Your whole collection, every year. */
  buys: WrappedItem[];
  wishlist: WrappedItem[];
  /** Your Purchases page; empty until it's synced. */
  purchases: WrappedPurchase[];
  /** Units of one shared base per unit of each currency, a yearly average bundled per release. */
  rates: Readonly<Record<string, number>>;
  /** Other fans' purchase times of each matchKey you own, from `matchOwnership`. */
  otherBuyers: ReadonlyMap<ItemKey, readonly number[]>;
  crateMates: WrappedCrateMate[];
  heard: WrappedHeard[];
  /** Lifetime counts of your Crater database. */
  crowd: { fans: number; collections: number };
  follows: WrappedFollow[];
  followReleases: WrappedFollowRelease[];
  /** Your own Crater tag names per item. */
  ownTags: ReadonlyMap<ItemKey, readonly string[]>;
}

/** Something a slide could play: one of your items, or a release by an account you follow. */
export type Candidate = WrappedItem | WrappedFollowRelease;

/** A scorer's output before tracks are picked: the slide's candidates, best first. */
export type SlideDraft<S extends ShownSlide> = Omit<S, 'track' | 'hidden' | 'covers'> & {
  hidden?: undefined;
  candidates: Candidate[];
  /** What the slide shows, when it isn't its candidates. */
  covers?: Candidate[];
};

export type Scored<S extends ShownSlide> = SlideDraft<S> | HiddenSlide;

export function hidden(kind: ShownSlide['kind'], reason: HiddenSlide['reason']): HiddenSlide {
  return { kind, hidden: true, reason };
}
