import { isCompilation } from './compilation';
import { itemKey, parseBandcampDate } from './keys';
import { collectionListRequest, firstPageToken, type BandcampRequest } from './requests';
import { rawCollectionResponse, type RawCollectionItem } from './schemas';
import type {
  CollectionItem,
  CollectionList,
  CollectionOrderEntry,
  CollectionPage,
  EntryCard,
  OwnerList,
  TralbumType,
} from './types';
import { assertNotApiError, validate } from './validate';
import type { z } from 'zod';

const PURCHASE_KINDS = ['album', 'track', 'package'] as const;

function isPurchaseKind(value: string): value is CollectionItem['purchaseKind'] {
  return (PURCHASE_KINDS as readonly string[]).includes(value);
}

function isTralbumType(value: string): value is TralbumType {
  return value === 'a' || value === 't';
}

/** Maps one raw item. Returns null for item kinds we don't track (e.g. subscriptions). */
export function toCollectionItem(raw: RawCollectionItem): CollectionItem | null {
  const tralbumType = raw.tralbum_type;
  if (!isPurchaseKind(raw.item_type) || !isTralbumType(tralbumType)) return null;
  const isAlbumTrack = tralbumType === 't' && raw.album_id != null;
  return {
    itemKey: itemKey(tralbumType, raw.tralbum_id),
    albumKey: isAlbumTrack ? itemKey('a', raw.album_id as number) : null,
    title: raw.item_title,
    artist: raw.band_name,
    bandId: raw.band_id,
    url: raw.item_url,
    artId: raw.item_art_id ?? null,
    purchaseKind: raw.item_type,
    label: raw.label || null,
    labelId: raw.label_id ?? null,
    genreId: raw.genre_id ?? null,
    otherOwners: raw.also_collected_count ?? null,
    addedAt: parseBandcampDate(raw.purchased ?? raw.added),
    compilation: isCompilation({ artist: raw.band_name, title: raw.item_title }),
  };
}

type RawCollectionData = Extract<z.infer<typeof rawCollectionResponse>, { items: unknown }>;
type Track = EntryCard['tracks'][number];

function toTracks(raws: NonNullable<RawCollectionData['tracklists']>[string] | undefined): Track[] {
  return (raws ?? []).flatMap((raw) =>
    raw.id == null ? [] : [{ id: raw.id, title: raw.title ?? '' }],
  );
}

function toEntryCard(raw: RawCollectionItem, data: RawCollectionData): EntryCard {
  const tracks = toTracks(data.tracklists?.[`${raw.tralbum_type}${raw.tralbum_id}`]);
  const featuredId = raw.featured_track ?? null;
  const saleKey =
    raw.sale_item_id == null ? null : `${raw.sale_item_type ?? ''}${raw.sale_item_id}`;
  return {
    why: raw.why || null,
    featuredTrack:
      featuredId === null
        ? null
        : {
            id: featuredId,
            title:
              tracks.find((track) => track.id === featuredId)?.title ??
              raw.featured_track_title ??
              '',
          },
    favoriteIsCustom: raw.featured_track_is_custom ?? false,
    tracks: raw.tralbum_type === 'a' ? tracks : [],
    downloadUrl: (saleKey !== null && data.redownload_urls?.[saleKey]) || null,
    isPrivate: raw.is_private ?? false,
    gift: raw.gift_id == null ? null : { id: raw.gift_id, to: raw.gift_recipient_name || null },
  };
}

function toOrderEntry(raw: RawCollectionItem, data: RawCollectionData): CollectionOrderEntry {
  // For albums and tracks the entry's id is the release's (collection_items-p1.json).
  return {
    itemId: raw.item_id ?? raw.tralbum_id,
    itemKey: toCollectionItem(raw)?.itemKey ?? null,
    card: toEntryCard(raw, data),
    addedAt: parseBandcampDate(raw.purchased ?? raw.added),
  };
}

export function toCollectionItems(raws: RawCollectionItem[]): CollectionItem[] {
  return raws.map(toCollectionItem).filter((item): item is CollectionItem => item !== null);
}

/** Parses a collection_items, wishlist_items, hidden_items or gifts_given_items response. */
export function parseCollectionPage(json: unknown, source = 'collection_items'): CollectionPage {
  const data = assertNotApiError(validate(rawCollectionResponse, json, source), source);
  // Bandcamp's own grids leave out entries you hid, and so do we, except in the hidden list
  // itself (decisions §33, §35).
  const shown =
    source === LIST_SOURCES.hidden ? data.items : data.items.filter((raw) => !raw.hidden);
  return {
    items: toCollectionItems(shown),
    order: shown.map((raw) => toOrderEntry(raw, data)),
    moreAvailable: data.more_available,
    // last_token points at the 20th item whatever `count` was, so with bigger batches it would
    // re-fetch most of the page. Continue from the last item's own token instead.
    nextToken: data.items.at(-1)?.token ?? data.last_token,
    nextIsGift: data.items.at(-1)?.gift_id != null,
  };
}

/** Performs a request and returns the parsed JSON body. The service worker supplies this. */
export type FetchJson = (request: BandcampRequest) => Promise<unknown>;

const LIST_SOURCES: Record<CollectionList | OwnerList, string> = {
  collection: 'collection_items',
  wishlist: 'wishlist_items',
  hidden: 'hidden_items',
  giftsGiven: 'gifts_given_items',
};

/** Fetches and parses one page of a fan's collection or wishlist, or your hidden or gifts list. */
export async function fetchCollectionPage(
  fetchJson: FetchJson,
  list: CollectionList | OwnerList,
  fanId: number,
  olderThan: { token: string; isGift: boolean },
  count: number,
): Promise<CollectionPage> {
  const json = await fetchJson(collectionListRequest(list, fanId, olderThan, count));
  return parseCollectionPage(json, LIST_SOURCES[list]);
}

/**
 * Pages through a fan's collection or wishlist, newest first, following `last_token`.
 * Lazy: the next request is only sent when the consumer asks for the next page,
 * so the consumer controls pacing and can stop early.
 */
export async function* collectionPages(
  fetchJson: FetchJson,
  list: CollectionList | OwnerList,
  fanId: number,
  batchSize: number,
  startToken: string = firstPageToken(),
): AsyncGenerator<CollectionPage> {
  let olderThan = { token: startToken, isGift: false };
  for (;;) {
    const page = await fetchCollectionPage(fetchJson, list, fanId, olderThan, batchSize);
    yield page;
    // A repeated token would loop forever, so treat it as the end.
    if (!page.moreAvailable || page.nextToken === null || page.nextToken === olderThan.token) {
      return;
    }
    olderThan = { token: page.nextToken, isGift: page.nextIsGift };
  }
}
