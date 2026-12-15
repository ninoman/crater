import { isCompilation } from './compilation';
import { ParserError } from './errors';
import { readBlobById, readDataAttribute, readLdJson } from './html';
import { itemKey, parseBandcampDate } from './keys';
import { releasePageRequest, type BandcampRequest } from './requests';
import { rawCollectorsBlob, rawLdJson, rawTralbum } from './schemas';
import { toSupporter } from './supporters';
import type { ReleasePage } from './types';
import { validate } from './validate';

function readLd(html: string): { tags: string[]; albumTitle: string | null } {
  const ld = readLdJson(html);
  if (ld === null) return { tags: [], albumTitle: null };
  const { keywords, inAlbum } = validate(rawLdJson, ld, 'ld+json');
  const list = typeof keywords === 'string' ? keywords.split(',') : (keywords ?? []);
  return {
    tags: [...new Set(list.map((tag) => tag.trim().toLowerCase()).filter(Boolean))],
    albumTitle: inAlbum?.name ?? null,
  };
}

/** Parses an album or track page. */
export function parseReleasePage(html: string): ReleasePage {
  const tralbumJson = readDataAttribute(html, 'tralbum');
  if (tralbumJson === null) throw new ParserError('release page', 'no data-tralbum attribute');
  const tralbum = validate(rawTralbum, tralbumJson, 'data-tralbum');
  const type = tralbum.item_type === 'album' ? 'a' : 't';
  const albumId = type === 't' ? tralbum.current.album_id : null;
  const albumKey = albumId == null ? null : itemKey('a', albumId);
  const { tags, albumTitle } = readLd(html);

  // A release with no supporters yet has no collectors blob.
  const collectorsJson = readBlobById(html, 'collectors-data');
  const collectors =
    collectorsJson === null
      ? null
      : validate(rawCollectorsBlob, collectorsJson, '#collectors-data');

  return {
    item: {
      itemKey: itemKey(type, tralbum.id),
      albumKey,
      title: tralbum.current.title,
      artist: tralbum.artist,
      bandId: tralbum.current.band_id,
      url: tralbum.url,
      artId: tralbum.art_id ?? null,
      tags,
      releaseDate: parseBandcampDate(tralbum.current.release_date ?? tralbum.album_release_date),
      compilation: isCompilation({
        artist: tralbum.artist,
        title: tralbum.current.title,
        trackArtists: (tralbum.trackinfo ?? []).map((track) => track.artist ?? null),
        albumTitle,
      }),
    },
    supporters: collectors
      ? [
          ...collectors.reviews.map((raw) => toSupporter(raw, true)),
          ...collectors.thumbs.map((raw) => toSupporter(raw, false)),
        ]
      : [],
    album:
      albumKey && tralbum.album_url
        ? { itemKey: albumKey, url: new URL(tralbum.album_url, tralbum.url).href }
        : null,
    moreThumbsAvailable: collectors?.more_thumbs_available ?? false,
    moreReviewsAvailable: collectors?.more_reviews_available ?? false,
  };
}

/** Performs a request and returns the body as text. The service worker supplies this. */
export type FetchText = (request: BandcampRequest) => Promise<string>;

export async function fetchReleasePage(fetchText: FetchText, url: string): Promise<ReleasePage> {
  return parseReleasePage(await fetchText(releasePageRequest(url)));
}
