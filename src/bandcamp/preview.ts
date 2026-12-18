import { ParserError } from './errors';
import { readDataAttribute } from './html';
import { itemKey, parseBandcampDate } from './keys';
import type { FetchText } from './release';
import { releasePageRequest } from './requests';
import { rawTralbumTracks } from './schemas';
import type { FetchedPreview, ItemKey, PreviewTrack } from './types';
import { validate } from './validate';

/** Reads the streamable tracks from an album or track page's `data-tralbum`. */
export function parseReleasePreview(html: string): FetchedPreview {
  const json = readDataAttribute(html, 'tralbum');
  if (json === null) throw new ParserError('release page', 'no data-tralbum attribute');
  const tralbum = validate(rawTralbumTracks, json, 'data-tralbum');
  const { featured_track_id: featured, trackinfo } = tralbum;

  const tracks: PreviewTrack[] = [];
  for (const raw of trackinfo) {
    const streamUrl = raw.file?.['mp3-128'];
    if (!streamUrl) continue;
    tracks.push({
      itemKey: raw.track_id == null ? null : itemKey('t', raw.track_id),
      title: raw.title ?? '',
      url: tralbum.url && raw.title_link ? new URL(raw.title_link, tralbum.url).href : undefined,
      duration: raw.duration ?? 0,
      streamUrl,
    });
  }
  const startIndex = Math.max(
    0,
    tracks.findIndex((track) => featured != null && track.itemKey === itemKey('t', featured)),
  );
  const matchKey = previewMatchKey(tralbum);
  const ofAlbum = tralbum.item_type === 'track' && tralbum.current?.album_id != null;
  const { id, item_type: type } = tralbum;
  return {
    matchKey,
    tracks,
    trackCount: ofAlbum ? null : tracks.length,
    startIndex,
    ownKey: id == null || type == null ? null : itemKey(type === 'album' ? 'a' : 't', id),
    // As release pages read it: a track page may only have its album's (decisions §61).
    releaseDate: parseBandcampDate(tralbum.current?.release_date ?? tralbum.album_release_date),
  };
}

/** The page's own key, or its album's for a track on one. */
function previewMatchKey({
  id,
  item_type: type,
  current,
}: {
  id?: number | null;
  item_type?: 'album' | 'track' | null;
  current?: { album_id?: number | null } | null;
}): ItemKey | null {
  if (id == null || type == null) return null;
  const albumId = type === 'track' ? current?.album_id : null;
  return albumId == null ? itemKey(type === 'album' ? 'a' : 't', id) : itemKey('a', albumId);
}

export async function fetchReleasePreview(
  fetchText: FetchText,
  url: string,
): Promise<FetchedPreview> {
  return parseReleasePreview(await fetchText(releasePageRequest(url)));
}
