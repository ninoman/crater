// Domain shapes produced by the parsers. Nothing outside src/bandcamp sees raw Bandcamp JSON.

export type TralbumType = 'a' | 't';

/** "a123" (album) or "t456" (track). The key for every release in the DB. */
export type ItemKey = `${TralbumType}${number}`;

export interface ReleaseInfo {
  itemKey: ItemKey;
  /** For a track that belongs to an album, the album's key. Drives matchKey (decisions §3.8). */
  albumKey: ItemKey | null;
  title: string;
  artist: string;
  /** Selling account; used as the label proxy (decisions §3.3). */
  bandId: number;
  url: string;
  artId: number | null;
}

export interface ReleasePageItem extends ReleaseInfo {
  tags: string[];
  /** ms since epoch; the track's own date, else its album's (decisions §61). */
  releaseDate: number | null;
  /** From the artist, title and track artists (decisions §17). */
  compilation: boolean;
}

export interface CollectionItem extends ReleaseInfo {
  purchaseKind: 'album' | 'track' | 'package';
  /**
   * The record label, when the release is on one but sold from the artist's account. Null when
   * the selling account is itself the label (then bandId is the label) or there's no label.
   */
  label: string | null;
  labelId: number | null;
  /** Bandcamp's main genre id (genreName); null when the artist set none. */
  genreId: number | null;
  /** Bandcamp's also_collected_count: how many other fans own this release. */
  otherOwners: number | null;
  /** ms since epoch; purchase date for collections, added date for wishlists. */
  addedAt: number | null;
  /** From the artist and title only: collection pages don't list track artists (§17). */
  compilation: boolean;
}

export interface Supporter {
  fanId: number;
  username: string;
  name: string;
  imageId: number | null;
  /** Pagination token; also encodes the purchase time. */
  token: string;
  purchasedAt: number | null;
  isReviewer: boolean;
}

export interface SupportersPage {
  supporters: Supporter[];
  moreAvailable: boolean;
}

export interface ReleasePage {
  item: ReleasePageItem;
  /** First page of supporters embedded in the HTML: reviewers, then thumbs. */
  supporters: Supporter[];
  /** For a track that belongs to an album, the album, so its buyers can be listed too. */
  album: { itemKey: ItemKey; url: string } | null;
  moreThumbsAvailable: boolean;
  moreReviewsAvailable: boolean;
}

/**
 * One entry of a collection in Bandcamp's order: its own id, which a reorder sends back, and
 * the release when it's one we track (null for subscriptions).
 */
export interface CollectionOrderEntry {
  itemId: number;
  itemKey: ItemKey | null;
  /** Bandcamp's card parts for the entry; absent on entries stored before decisions §34. */
  card?: EntryCard;
  /** When you bought or gave it; absent on entries stored before decisions §35. */
  addedAt?: number | null;
}

/** What your own collection's card shows beyond the release (decisions §34). */
export interface EntryCard {
  /** Your note on why you love it, or null. */
  why: string | null;
  /** The featured track; on an album, the one you picked when `favoriteIsCustom`. */
  featuredTrack: { id: number; title: string } | null;
  favoriteIsCustom: boolean;
  /** An album's tracks, to pick a favourite from; empty for a track. */
  tracks: { id: number; title: string }[];
  /** Your download page for it; null off your own collection. */
  downloadUrl: string | null;
  /** A private item's favourite track can't be changed. */
  isPrivate: boolean;
  /** Set on a gift you gave: its id and who you gave it to (decisions §35). */
  gift: { id: number; to: string | null } | null;
}

export interface CollectionPage {
  items: CollectionItem[];
  /** Every entry on the page in Bandcamp's order, subscriptions included. */
  order: CollectionOrderEntry[];
  moreAvailable: boolean;
  /** older_than_token for the page after this one. */
  nextToken: string | null;
  /** Whether that token is a gift's; Bandcamp's hidden and gifts lists page on it. */
  nextIsGift: boolean;
}

/** What a fan page's item card says about a release (decisions §21). */
export interface FanItemCard {
  itemKey: ItemKey;
  /** Selling account. */
  bandId: number;
  title: string;
  artist: string;
  /** The album's page for a track on an album: cards link to the album. */
  url: string;
  artId: number | null;
}

/** What playing an item card needs beyond its page's URL (decisions §69). */
export interface FanCardPlay {
  itemKey: ItemKey;
  bandId: number;
  /** The track the card plays: the fan's favourite or the featured one of an album. */
  startTrack: ItemKey | null;
}

/** A fan's profile page as pass 1 reads it (decisions §12). */
export interface FanProfile {
  fanId: number;
  username: string;
  /** Collection size, `collection_data.item_count`. */
  itemCount: number;
  /**
   * Bandcamp's "N items in common" with the viewer. 0 when signed in and the line is missing;
   * null logged out or on your own page, where there's nothing to compare.
   */
  inCommon: number | null;
  favouriteGenre: string | null;
  location: string | null;
  signedIn: boolean;
}

export interface FanPage {
  fanId: number;
  username: string;
  name: string;
  isOwnPage: boolean;
  collection: { itemCount: number; hiddenCount: number; lastToken: string | null };
  wishlist: { itemCount: number; hidden: boolean; lastToken: string | null };
  /** First items of the collection, newest first, as embedded in the page. */
  firstItems: CollectionItem[];
  /** The artists-and-labels and fans lists the fan follows, first rows from the page. */
  following: { bands: FollowingList; fans: FollowingList };
  /** The fan who is logged in while viewing, or null when logged out. */
  viewer: Viewer | null;
}

/** An artist's page colours, as `#rrggbb`. */
export interface PageDesign {
  /** The content column the release sits on. */
  background: string;
  text: string;
  secondaryText: string;
  link: string;
}

/** The logged-in fan, as seen in any page's `#pagedata`. */
export interface Viewer {
  fanId: number;
  username: string;
}

export type CollectionList = 'collection' | 'wishlist';

/** Your own lists beside the collection: what you hid from it, and what you gave (decisions §35). */
export type OwnerList = 'hidden' | 'giftsGiven';

/** Artists and labels are both band accounts; nothing marks a label (decisions §8). */
export type FollowingKind = 'fan' | 'band';

export interface FollowingRow {
  kind: FollowingKind;
  /** `band_id` or `fan_id`. */
  id: number;
  name: string;
  /** A fan's profile, or a band's subdomain or custom domain. */
  url: string;
  imageId: number | null;
  location: string | null;
  /** ms since epoch. */
  followedAt: number | null;
}

export interface FollowingPage {
  rows: FollowingRow[];
  moreAvailable: boolean;
  /** older_than_token for the page after this one. */
  nextToken: string | null;
}

/** One following list as embedded in a fan page. */
export interface FollowingList {
  itemCount: number;
  lastToken: string | null;
  /** Newest first. */
  firstRows: FollowingRow[];
}

/** One streamable track, for the preview player. */
export interface PreviewTrack {
  /** The track's own key, or null when the page doesn't name it. */
  itemKey: ItemKey | null;
  title: string;
  /** The track's own page, when the source names it. */
  url?: string;
  /** Seconds. */
  duration: number;
  /** A signed mp3 URL that expires, so fetch it shortly before playing. */
  streamUrl: string;
}

export interface ReleasePreview {
  /** What a play of it marks heard: the album for an album's track (decisions §3.8, §22). */
  matchKey: ItemKey | null;
  tracks: PreviewTrack[];
  /**
   * Streamable tracks on the release `matchKey` names, so it's heard once all are. Null on a
   * track page of an album, which lists only its own track.
   */
  trackCount: number | null;
  /** Where playback starts: the page's featured track, until the worker picks a better one. */
  startIndex: number;
}

/** A preview read from Bandcamp, with the release date the same response carries (decisions §62). */
export interface FetchedPreview extends ReleasePreview {
  /** The page's own release, whose item the date belongs to. */
  ownKey: ItemKey | null;
  releaseDate: number | null;
}

/** One release in a band account's discography (decisions §23). */
export interface DiscographyRelease {
  itemKey: ItemKey;
  /** The account selling it: the band itself, or one of a label's artists. */
  sellerId: number;
  title: string;
  artist: string;
  artId: number | null;
  /** Bandcamp's release date, in ms. In the future for a pre-order. */
  releasedAt: number | null;
}

export interface Discography {
  bandId: number;
  name: string;
  /** The account's profile picture (an image id, not art); null when it has none. */
  imageId: number | null;
  releases: DiscographyRelease[];
}

/**
 * A release in an artist's or label's catalogue (decisions §60), from a `/music` page, the album
 * search or `band_details`.
 */
export interface CatalogRelease {
  itemKey: ItemKey;
  /** The band account selling it. */
  sellerId: number;
  title: string;
  /** The artist line, which for a label's release is the artist, not the seller. */
  artist: string;
  artId: number | null;
  /** Without query or fragment. Null from `band_details`, which gives none. */
  url: string | null;
}

/** A band account found by the band search. */
export interface BandSearchHit {
  bandId: number;
  name: string;
  /** The account's origin, `https://name.bandcamp.com`. */
  url: string;
  isLabel: boolean;
}

/** A band account's catalogue: what its `/music` page or `band_details` lists. */
export interface BandCatalog {
  bandId: number;
  name: string;
  url: string;
  /** Bandcamp's own flag on `/music`; from `band_details`, whether it lists an artist roster. */
  isLabel: boolean;
  releases: CatalogRelease[];
}

/** What a release's details add to its discography entry. */
export interface ReleaseDetails {
  itemKey: ItemKey;
  /** For a track that belongs to an album, the album's key. */
  albumKey: ItemKey | null;
  url: string;
  releasedAt: number | null;
  preorder: boolean;
}

/** What a line on your Purchases page bought. `other`: a type we haven't seen yet. */
export type PurchaseKind = 'album' | 'track' | 'gift-card' | 'merch' | 'other';

/**
 * One line of your Purchases page (decisions §44). Payer, card, address, email and download
 * fields are dropped here and never leave `bandcamp/`.
 */
export interface Purchase {
  saleItemId: number;
  /** The album or track; null for gift cards, merch and anything that isn't a release. */
  itemKey: ItemKey | null;
  kind: PurchaseKind;
  /** What you paid, in major units of `currency`: tips included, shipping and tax not. */
  paid: number;
  currency: string;
  paidAt: number;
  sellerBandId: number;
  sellerName: string;
  /** Bought for someone else. */
  gift: boolean;
  preorder: boolean;
  subscription: boolean;
  /** Amount refunded, 0 when none. */
  refunded: number;
}

export interface PurchasesPage {
  purchases: Purchase[];
  /** Null on the page past the last purchase. */
  nextToken: string | null;
}
