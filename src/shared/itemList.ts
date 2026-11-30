// Shapes of your wishlist and collection on the message bus, shared by the worker and the
// profile page (decisions §14, §24).

import type { Collectors, EntryCard, ItemKey } from '../bandcamp';

/**
 * The lists the profile page takes over: the wishlist, and the collection with its hidden items
 * and gifts given beside it (decisions §35).
 */
export type ListSource = 'wishlist' | 'collection' | 'hidden' | 'giftsGiven';

/** Your tags on a release, and which of your lists it's in. */
export interface ItemTags {
  source: ListSource;
  tagIds: number[];
}

/** A release in your wishlist or collection, with what you added to it. */
export interface ListedItem {
  itemKey: ItemKey;
  title: string;
  artist: string;
  /** The label when the release is on one but sold from the artist's account, else null. */
  label: string | null;
  url: string;
  coverUrl: string | null;
  /** When you wishlisted or bought it; null when Bandcamp didn't say. */
  addedAt: number | null;
  tagIds: number[];
  /** Wishlist only: how many of your top crate mates own it. */
  crateMateOwners: number;
  /** How many other fans have it, as Bandcamp counts; null when it hasn't said. */
  otherOwners: number | null;
  /** Bandcamp's card parts; null on the wishlist or before a sync stored them. */
  card: EntryCard | null;
}

/** How saving a new collection order went (decisions §29). */
export type CollectionReorderResult =
  | { status: 'done' }
  /** Bandcamp gave no session to post with. */
  | { status: 'signed-out' }
  /** Bandcamp doesn't sort collections this big. */
  | { status: 'too-many'; limit: number }
  /** No sync has read the whole collection yet, so its order isn't known. */
  | { status: 'not-synced' };

/** How hiding or unhiding a release, or editing its note, went (decisions §33, §34, §35). */
export type CollectionPostResult =
  | { status: 'done' }
  /** Bandcamp gave no session to post with. */
  | { status: 'signed-out' };

/** Your note on a release and the album track you love most (decisions §34). */
export interface CollectionNote {
  why: string;
  /** Null keeps Bandcamp's featured track. */
  favoriteTrackId: number | null;
}

export type { Collectors };

/** The card as Bandcamp shows it once `note` is saved. */
export function cardWithNote(card: EntryCard, note: CollectionNote): EntryCard {
  const favorite = card.tracks.find((track) => track.id === note.favoriteTrackId);
  return {
    ...card,
    why: note.why || null,
    featuredTrack: favorite ?? card.featuredTrack,
    favoriteIsCustom: favorite !== undefined || card.favoriteIsCustom,
  };
}

/** Whether two reads of the same item would render the same card. */
export function sameListedItem(a: ListedItem, b: ListedItem): boolean {
  return (
    a.itemKey === b.itemKey &&
    a.title === b.title &&
    a.artist === b.artist &&
    a.label === b.label &&
    a.url === b.url &&
    a.coverUrl === b.coverUrl &&
    a.addedAt === b.addedAt &&
    a.tagIds.length === b.tagIds.length &&
    a.tagIds.every((id, i) => id === b.tagIds[i]) &&
    a.crateMateOwners === b.crateMateOwners &&
    a.otherOwners === b.otherOwners &&
    JSON.stringify(a.card) === JSON.stringify(b.card)
  );
}
