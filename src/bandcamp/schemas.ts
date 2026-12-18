// Raw Bandcamp shapes, validated with zod. Only the fields we use are declared; the rest is ignored.
// Recorded samples of each shape live in tests/fixtures.

import { z } from 'zod';

const apiError = z.object({ error: z.literal(true) });

export const rawCollectionItem = z.object({
  item_type: z.string(),
  /**
   * Bandcamp's id for the entry, which the collection's reorder POST sends back (decisions §29).
   * Optional so a change to it can't stop scans, which don't need it.
   */
  item_id: z.number().nullish(),
  tralbum_id: z.number(),
  /** 'a' or 't' for releases; subscriptions use 's'. */
  tralbum_type: z.string(),
  album_id: z.number().nullish(),
  item_title: z.string(),
  band_id: z.number(),
  band_name: z.string(),
  /** Set when the release is on a label but sold from the artist's own account. */
  label: z.string().nullish(),
  label_id: z.number().nullish(),
  /** Bandcamp's main genre (bandcamp/genres.ts); null when the artist set none. */
  genre_id: z.number().nullish(),
  also_collected_count: z.number().nullish(),
  item_art_id: z.number().nullish(),
  item_url: z.string(),
  purchased: z.string().nullish(),
  added: z.string().nullish(),
  /** This item's position in the list, usable as older_than_token for the next page. */
  token: z.string().nullish(),
  /** Set (1) on an entry you hid from your collection; null in every fixture (decisions §33). */
  hidden: z.unknown().optional(),
  // What your own collection says beyond the release: Bandcamp's card parts (decisions §34).
  /** Your note on why you love it; null when you haven't written one. */
  why: z.string().nullish(),
  featured_track: z.number().nullish(),
  featured_track_title: z.string().nullish(),
  /** True when you picked the album's featured track yourself. */
  featured_track_is_custom: z.boolean().nullish(),
  is_private: z.boolean().nullish(),
  /** With sale_item_id, the key of its download link in redownload_urls ("p" + id). */
  sale_item_type: z.string().nullish(),
  sale_item_id: z.number().nullish(),
  /** Set on a gift you gave, in your gifts given and hidden lists (decisions §35). */
  gift_id: z.number().nullish(),
  gift_recipient_name: z.string().nullish(),
});
export type RawCollectionItem = z.infer<typeof rawCollectionItem>;

export const rawCollectionResponse = z.union([
  apiError,
  z.object({
    items: z.array(rawCollectionItem),
    /** Only on your own collection, keyed by sale_item_type + sale_item_id. */
    redownload_urls: z.record(z.string(), z.string()).nullish(),
    /** Each item's tracks, keyed by tralbum_type + tralbum_id; whole albums on your own. */
    tracklists: z
      .record(
        z.string(),
        z.array(z.looseObject({ id: z.number().nullish(), title: z.string().nullish() })),
      )
      .nullish(),
    more_available: z.boolean(),
    last_token: z.string().nullable(),
  }),
]);

export const rawSupporter = z.object({
  fan_id: z.number(),
  /** A reviewer's note on why they love it; only in tralbumcollectors' reviews. */
  why: z.string().nullish(),
  username: z.string(),
  name: z.string().nullish(),
  image_id: z.number().nullish(),
  token: z.string(),
});
export type RawSupporter = z.infer<typeof rawSupporter>;

export const rawSupportersResponse = z.union([
  apiError,
  z.object({ results: z.array(rawSupporter), more_available: z.boolean() }),
]);

export const rawCollectorsBlob = z.object({
  thumbs: z.array(rawSupporter),
  reviews: z.array(rawSupporter),
  more_thumbs_available: z.boolean(),
  more_reviews_available: z.boolean(),
});

export const rawTralbum = z.object({
  id: z.number(),
  item_type: z.enum(['album', 'track']),
  artist: z.string(),
  art_id: z.number().nullish(),
  url: z.string(),
  /** A track's album, relative to the band's host: "/album/promises". */
  album_url: z.string().nullish(),
  /** The album's date; on a track page the track's own is often null (decisions §61). */
  album_release_date: z.string().nullish(),
  current: z.object({
    title: z.string(),
    release_date: z.string().nullish(),
    band_id: z.number(),
    album_id: z.number().nullish(),
    /** 0 when it's free or name-your-price from nothing; otherwise not always the price on offer (a discount). */
    minimum_price: z.number().nullish(),
    /** The price the page actually asks, discounts applied; matches the page's JSON-LD offer. */
    minimum_price_nonzero: z.number().nullish(),
  }),
  /** A track's own artist line: null on a normal album, set per track on a compilation. */
  trackinfo: z
    .array(
      z.object({
        artist: z.string().nullish(),
        track_id: z.number().nullish(),
        /** Relative to the band's host: "/track/movement-1". */
        title_link: z.string().nullish(),
        /** False on a track sold only with its album (decisions §42); a number (2) once you own it. */
        is_downloadable: z.union([z.boolean(), z.number()]).nullish(),
      }),
    )
    .nullish(),
});

/** The tracks a release page can stream. `file` is null for tracks Bandcamp won't play. */
export const rawTralbumTracks = z.object({
  id: z.number().nullish(),
  /** The page's own URL, which a track's relative `title_link` resolves against. */
  url: z.string().nullish(),
  item_type: z.enum(['album', 'track']).nullish(),
  album_release_date: z.string().nullish(),
  current: z
    .object({ album_id: z.number().nullish(), release_date: z.string().nullish() })
    .nullish(),
  featured_track_id: z.number().nullish(),
  trackinfo: z.array(
    z.object({
      track_id: z.number().nullish(),
      title: z.string().nullish(),
      /** Relative to the band's host: "/track/movement-1". */
      title_link: z.string().nullish(),
      duration: z.number().nullish(),
      file: z.object({ 'mp3-128': z.string().nullish() }).nullish(),
    }),
  ),
});

export const rawLdJson = z.object({
  keywords: z.union([z.array(z.string()), z.string()]).nullish(),
  /** On a track page, the album it's from. */
  inAlbum: z.object({ name: z.string().nullish() }).nullish(),
});

const rawViewer = z.object({ id: z.number(), username: z.string() });

/** The part of any page's `#pagedata` that names the logged-in fan. */
export const rawViewerPagedata = z.object({
  identities: z.object({ fan: rawViewer.nullish() }).nullish(),
});

/** The part of a fan page's `#pagedata` that says whether it's the logged-in fan's own. */
export const rawOwnPagePagedata = z.object({
  fan_data: z.object({ is_own_page: z.boolean().nullish() }).nullish(),
});

/** The part of a fan page's `#pagedata` that says whose page it is. */
export const rawViewedFanPagedata = z.object({
  fan_data: z.object({ fan_id: z.number() }),
});

/** The part of a band page's `data-band` attribute that says whose page it is. */
export const rawBandData = z.object({ id: z.number() });

/** `data-tralbum` on a band's home page holds only a url; on a release page it has the item. */
export const rawTralbumMarker = z.object({ id: z.number().nullish() });

const rawListData = z.object({
  item_count: z.number(),
  last_token: z.string().nullable(),
  sequence: z.array(z.string()).nullish(),
});

export const rawFanPagedata = z.object({
  fan_data: z.object({
    fan_id: z.number(),
    username: z.string(),
    name: z.string().nullish(),
    is_own_page: z.boolean().nullish(),
  }),
  collection_data: rawListData.extend({ hidden_items_count: z.number().nullish() }),
  wishlist_data: rawListData.extend({ hidden: z.boolean().nullish() }),
  item_cache: z.object({ collection: z.record(z.string(), rawCollectionItem) }),
  identities: z.object({ fan: rawViewer.nullable() }),
});

/** What a fan page's `#pagedata` says about the fan for ranking them (decisions §12). */
export const rawFanProfilePagedata = z.object({
  fan_data: z.object({
    fan_id: z.number(),
    username: z.string(),
    is_own_page: z.boolean().nullish(),
    location: z.string().nullish(),
    fav_genre: z.string().nullish(),
  }),
  collection_data: z.object({ item_count: z.number() }),
  identities: z.object({ fan: rawViewer.nullable() }),
});

/** One row of `following_bands` / `following_fans` and of the fan page's `item_cache.following_*`. */
export const rawFollowee = z.object({
  /** Set on band rows only. */
  band_id: z.number().nullish(),
  /** Set on fan rows only. */
  fan_id: z.number().nullish(),
  name: z.string(),
  image_id: z.number().nullish(),
  url_hints: z
    .object({ subdomain: z.string().nullish(), custom_domain: z.string().nullish() })
    .nullish(),
  /** A fan's profile URL; username is its path. */
  trackpipe_url: z.string().nullish(),
  location: z.string().nullish(),
  date_followed: z.string().nullish(),
  token: z.string().nullish(),
});
export type RawFollowee = z.infer<typeof rawFollowee>;

export const rawFollowingResponse = z.union([
  apiError,
  z.object({
    followeers: z.array(rawFollowee),
    more_available: z.boolean(),
    last_token: z.string().nullable(),
  }),
]);

const rawFollowingData = z.object({
  item_count: z.number(),
  last_token: z.string().nullable(),
  /** Display order of the rows in `item_cache`, whose keys JS sorts numerically. */
  pending_sequence: z.array(z.string()).nullish(),
});

/** The part of a fan page's `#pagedata` that holds the first followings. */
export const rawFollowingPagedata = z.object({
  following_bands_data: rawFollowingData,
  following_fans_data: rawFollowingData,
  item_cache: z.object({
    following_bands: z.record(z.string(), rawFollowee),
    following_fans: z.record(z.string(), rawFollowee),
  }),
});

/** `#js-crumbs-data`: per-endpoint CSRF tokens. Empty when logged out. */
export const rawCrumbs = z.record(z.string(), z.string());

/** What `collect_item_cb` and `uncollect_item_cb` answer. Only `error` is read. */
export const rawCollectItemResponse = z.looseObject({ error: z.unknown().optional() });

/** `collection_reorder_cb`'s answer. An expired crumb is `{error: "invalid_crumb", crumb}`. */
export const rawReorderResponse = z.looseObject({
  error: z.unknown().optional(),
  crumb: z.string().optional(),
});

/**
 * What `hide_unhide_item` and `edit_collection_item` answer: `ok: true`, or an expired crumb's
 * `{error: "invalid_crumb", crumb}`.
 */
export const rawOwnerPostResponse = rawReorderResponse.extend({ ok: z.boolean().optional() });

/** The cart as a page carries it (`data-cart`) and as `cart/cb` hands it back on a resync. */
export const rawCart = z.looseObject({
  sync_num: z.number().nullish(),
  /** `item_type` is "a", "t" or "p" (a package); `id` is the cart line's. */
  items: z
    .array(z.looseObject({ id: z.number(), item_type: z.string(), item_id: z.number() }))
    .nullish(),
});

/**
 * What `cart/cb` answers. An add answers the new line's `id`. With `resync`, the request's
 * `sync_num` was stale and nothing changed; `cart_data` is the cart as it stands.
 */
export const rawCartResponse = z.looseObject({
  id: z.number().nullish(),
  sync_num: z.number().nullish(),
  resync: z.boolean().nullish(),
  unexpected_error: z.unknown().optional(),
  cart_data: rawCart.nullish(),
});

/** A line of your Purchases page. Only what Purchase keeps; payer and card fields are ignored. */
const rawOrderHistoryItem = z.object({
  sale_item_id: z.number(),
  item_id: z.number().nullish(),
  /** 'a' album, 't' track, 'g' gift card; merch also carries `merch_id`. */
  sale_item_type: z.string(),
  unit_price: z.number(),
  quantity: z.number().nullish(),
  currency: z.string(),
  payment_date: z.string(),
  selling_band_id: z.number().nullish(),
  seller_name: z.string().nullish(),
  merch_id: z.number().nullish(),
  preorder: z.boolean().nullish(),
  subscription_title: z.string().nullish(),
  gift_recipient_id: z.number().nullish(),
  gift_recipient_email: z.string().nullish(),
  refund_amount: z.number().nullish(),
});

export type RawOrderHistoryItem = z.infer<typeof rawOrderHistoryItem>;

/** `api/orderhistory/1/get_items`. A stale or missing crumb answers with a fresh one. */
export const rawOrderHistoryResponse = z.union([
  z.object({ error: z.literal('invalid_crumb'), crumb: z.string() }),
  apiError,
  z.object({ items: z.array(rawOrderHistoryItem), last_token: z.string().nullable() }),
]);
