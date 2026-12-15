// Bandcamp's public search, the endpoint its search box calls (decisions §60). Samples:
// tests/fixtures/search-bands.json, search-albums.json.

import { z } from 'zod';
import type { FetchJson } from './collection';
import { ParserError } from './errors';
import { itemKey } from './keys';
import { searchRequest } from './requests';
import type { BandSearchHit, CatalogRelease } from './types';
import { validate } from './validate';

const rawSearchResponse = z.object({
  auto: z.object({
    results: z.array(
      z.object({
        /** `b` band, `a` album; others are skipped. */
        type: z.string(),
        id: z.number(),
        name: z.string(),
        /** Albums: the selling account. */
        band_id: z.number().nullish(),
        /** Albums: the artist line, not the seller's name. */
        band_name: z.string().nullish(),
        item_url_root: z.string().nullish(),
        item_url_path: z.string().nullish(),
        art_id: z.number().nullish(),
        is_label: z.boolean().nullish(),
      }),
    ),
  }),
});

function required<T>(value: T | null | undefined, field: string): T {
  if (value == null) throw new ParserError('search', `result has no ${field}`);
  return value;
}

/** The accounts a band search found, best match first. */
export function parseBandSearch(json: unknown): BandSearchHit[] {
  return validate(rawSearchResponse, json, 'search').auto.results.flatMap((raw) =>
    raw.type === 'b'
      ? [
          {
            bandId: raw.id,
            name: raw.name,
            url: required(raw.item_url_root, 'item_url_root'),
            isLabel: raw.is_label ?? false,
          },
        ]
      : [],
  );
}

/** The releases an album search found: any account's, with the URL Bandcamp lists. */
export function parseAlbumSearch(json: unknown): CatalogRelease[] {
  return validate(rawSearchResponse, json, 'search').auto.results.flatMap((raw) =>
    raw.type === 'a'
      ? [
          {
            itemKey: itemKey('a', raw.id),
            sellerId: required(raw.band_id, 'band_id'),
            title: raw.name,
            artist: required(raw.band_name, 'band_name'),
            artId: raw.art_id ?? null,
            url: required(raw.item_url_path, 'item_url_path'),
          },
        ]
      : [],
  );
}

export async function fetchBandSearch(fetchJson: FetchJson, text: string) {
  return parseBandSearch(await fetchJson(searchRequest('b', text)));
}

export async function fetchAlbumSearch(fetchJson: FetchJson, text: string) {
  return parseAlbumSearch(await fetchJson(searchRequest('a', text)));
}
