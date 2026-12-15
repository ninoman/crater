// A band account's releases and one release's details, from the mobile app's public API
// (decisions §23).

import type { FetchJson } from './collection';
import { ParserError } from './errors';
import {
  rawBandDetailsResponse,
  rawTralbumDetailsResponse,
  type RawDiscographyItem,
} from './discographySchemas';
import { itemKey, parseBandcampDate, parseItemKey } from './keys';
import { bandDetailsRequest, tralbumDetailsRequest } from './requests';
import type {
  BandCatalog,
  Discography,
  DiscographyRelease,
  ItemKey,
  ReleaseDetails,
} from './types';
import { assertNotApiError, validate } from './validate';

const ITEM_TYPES: Record<string, 'a' | 't'> = { album: 'a', track: 't' };

/** Maps one discography entry. Returns null for kinds we don't track (merch, say). */
export function toDiscographyRelease(raw: RawDiscographyItem): DiscographyRelease | null {
  const type = ITEM_TYPES[raw.item_type];
  if (!type) return null;
  return {
    itemKey: itemKey(type, raw.item_id),
    sellerId: raw.band_id,
    title: raw.title,
    artist: raw.artist_name || raw.band_name,
    artId: raw.art_id ?? null,
    releasedAt: parseBandcampDate(raw.release_date),
  };
}

/** Parses a band_details response. An unknown band is a BandcampApiError. */
export function parseDiscography(json: unknown): Discography {
  const data = assertNotApiError(
    validate(rawBandDetailsResponse, json, 'band_details'),
    'band_details',
  );
  return {
    bandId: data.id,
    name: data.name,
    imageId: data.bio_image_id ?? null,
    releases: data.discography.flatMap((raw) => toDiscographyRelease(raw) ?? []),
  };
}

/**
 * A band_details response as a catalogue, for accounts whose `/music` can't be read (custom
 * domains, decisions §5) or whose URL we don't know yet. Releases carry no URL.
 */
export function parseBandCatalog(json: unknown): BandCatalog {
  const data = assertNotApiError(
    validate(rawBandDetailsResponse, json, 'band_details'),
    'band_details',
  );
  if (!data.bandcamp_url) throw new ParserError('band_details', 'no bandcamp_url');
  return {
    bandId: data.id,
    name: data.name,
    url: new URL(data.bandcamp_url).origin,
    isLabel: (data.artists?.length ?? 0) > 0,
    releases: data.discography.flatMap((raw) => {
      const release = toDiscographyRelease(raw);
      return release
        ? [
            {
              itemKey: release.itemKey,
              sellerId: release.sellerId,
              title: release.title,
              artist: release.artist,
              artId: release.artId,
              url: null,
            },
          ]
        : [];
    }),
  };
}

export async function fetchBandCatalog(fetchJson: FetchJson, bandId: number): Promise<BandCatalog> {
  return parseBandCatalog(await fetchJson(bandDetailsRequest(bandId)));
}

/** Each release's date from a band_details response, by item: what `/music` doesn't give. */
export function parseReleaseDates(json: unknown): Record<ItemKey, number> {
  const data = assertNotApiError(
    validate(rawBandDetailsResponse, json, 'band_details'),
    'band_details',
  );
  const dates: Record<ItemKey, number> = {};
  for (const raw of data.discography) {
    const release = toDiscographyRelease(raw);
    if (release?.releasedAt != null) dates[release.itemKey] = release.releasedAt;
  }
  return dates;
}

/** Parses a tralbum_details response. A release that's gone is a BandcampApiError. */
export function parseReleaseDetails(json: unknown): ReleaseDetails {
  const data = assertNotApiError(
    validate(rawTralbumDetailsResponse, json, 'tralbum_details'),
    'tralbum_details',
  );
  return {
    itemKey: itemKey(data.type, data.id),
    albumKey: data.type === 't' && data.album_id != null ? itemKey('a', data.album_id) : null,
    url: data.bandcamp_url,
    releasedAt: data.release_date ? data.release_date * 1000 : null,
    preorder: data.is_preorder ?? false,
  };
}

export async function fetchDiscography(fetchJson: FetchJson, bandId: number): Promise<Discography> {
  return parseDiscography(await fetchJson(bandDetailsRequest(bandId)));
}

/** `sellerId` is the account selling the release, which for a label's artist isn't the label. */
export async function fetchReleaseDetails(
  fetchJson: FetchJson,
  sellerId: number,
  key: ItemKey,
): Promise<ReleaseDetails> {
  const { type, tralbumId } = parseItemKey(key);
  return parseReleaseDetails(await fetchJson(tralbumDetailsRequest(sellerId, type, tralbumId)));
}
