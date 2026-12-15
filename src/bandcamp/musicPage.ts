// An account's `/music` page: every release it sells, with URLs (decisions §60). The grid's first
// items are server-rendered `<li>`s; the rest sit in `data-client-items`. Sample:
// tests/fixtures/music-page-label.html. Strings, not a DOM: the service worker has none.

import { z } from 'zod';
import { ParserError } from './errors';
import { decodeEntities, readDataAttribute } from './html';
import { itemKey } from './keys';
import type { BandCatalog, CatalogRelease } from './types';
import { validate } from './validate';

const rawBand = z.object({
  id: z.number(),
  name: z.string(),
  url: z.string(),
  is_label: z.boolean().nullish(),
});

const rawClientItem = z.object({
  id: z.number(),
  type: z.string(),
  band_id: z.number(),
  /** Left out on the account's own releases. */
  artist: z.string().nullish(),
  title: z.string(),
  art_id: z.number().nullish(),
  /** Relative for the account's own releases, absolute for a label's roster accounts. */
  page_url: z.string(),
});

const ITEM_TYPES = { album: 'a', track: 't' } as const;

// A grid `<li>`: ids on the tag, the link and art, then the title with the artist line under it.
const GRID_ITEM =
  /<li\s+data-item-id="(album|track)-(\d+)"\s+data-band-id="(\d+)"[\s\S]*?<a href="([^"]*)">[\s\S]*?<p class="title">([\s\S]*?)<\/p>/g;
const ART = /\/img\/a?0*(\d+)_\d+\.jpg/;

function text(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Resolves a card's link against the account and drops `?label=…&tab=music`. */
function pageUrl(href: string, origin: string): string {
  const url = new URL(decodeEntities(href), origin);
  url.search = '';
  url.hash = '';
  return url.href;
}

function gridItems(html: string, bandName: string, origin: string): CatalogRelease[] {
  return [...html.matchAll(GRID_ITEM)].map(([card, type, id, bandId, href, title]) => {
    const [name = '', artist] = (title ?? '').split(/<br\s*\/?>/);
    const art = card?.match(ART)?.[1];
    return {
      itemKey: itemKey(ITEM_TYPES[type as keyof typeof ITEM_TYPES], Number(id)),
      sellerId: Number(bandId),
      title: text(name),
      artist: (artist && text(artist)) || bandName,
      artId: art ? Number(art) : null,
      url: pageUrl(href ?? '', origin),
    };
  });
}

function clientItems(html: string, bandName: string, origin: string): CatalogRelease[] {
  const json = readDataAttribute(html, 'client-items');
  if (json === null) return [];
  return validate(z.array(rawClientItem), json, 'data-client-items').flatMap((raw) => {
    const type = ITEM_TYPES[raw.type as keyof typeof ITEM_TYPES];
    return type
      ? [
          {
            itemKey: itemKey(type, raw.id),
            sellerId: raw.band_id,
            title: raw.title,
            artist: raw.artist ?? bandName,
            artId: raw.art_id ?? null,
            url: pageUrl(raw.page_url, origin),
          },
        ]
      : [];
  });
}

/**
 * The account and its releases, in page order, each once. Throws ParserError when the page isn't
 * an account's (no `data-band`) or its blobs changed shape.
 */
export function parseMusicPage(html: string): BandCatalog {
  const raw = readDataAttribute(html, 'band');
  if (raw === null) throw new ParserError('music page', 'no data-band');
  const band = validate(rawBand, raw, 'data-band');
  const origin = new URL(band.url).origin;
  const seen = new Set<string>();
  const releases = [
    ...gridItems(html, band.name, origin),
    ...clientItems(html, band.name, origin),
  ].filter((release) => !seen.has(release.itemKey) && seen.add(release.itemKey));
  return {
    bandId: band.id,
    name: band.name,
    url: origin,
    isLabel: band.is_label ?? false,
    releases,
  };
}
