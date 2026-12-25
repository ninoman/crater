// Reads a release's preview tracks: from its page, or the mobile API on a custom domain (§5).

import {
  fetchApiReleasePreview,
  fetchReleasePreview,
  type FanCardPlay,
  isAlbumKey,
  isBandcampUrl,
  type FetchJson,
  type FetchedPreview,
  type FetchText,
  type ReleasePreview,
} from '../bandcamp';
import { itemsAtUrls, setItemReleaseDates, trackBuyerCounts, type CraterDb } from '../db';
import { previewStartIndex } from '../scoring/previewStart';
import type { PreviewStartTrack } from '../shared/settings';
import { BlockedHostError } from './http';

/** The release's preview, starting at the track fans bought most on its own (§22) or the first (§63). */
export async function getReleasePreview(
  db: CraterDb,
  fetchers: { fetchJson: FetchJson; fetchText: FetchText },
  url: string,
  startTrack: PreviewStartTrack = 'most-bought',
  card?: FanCardPlay,
): Promise<ReleasePreview> {
  const preview = await fetchPreview(db, fetchers, url, card);
  // A fetched date is kept on the item, never clearing one (decisions §62). Only a nicety, so
  // a failed write, such as a full disk's QuotaExceededError, mustn't stop the music.
  if (preview.ownKey !== null) {
    await setItemReleaseDates(db, new Map([[preview.ownKey, preview.releaseDate]])).catch(
      (error: unknown) => console.warn('crater: could not save a release date', error),
    );
  }
  if (startTrack === 'first') return { ...preview, startIndex: 0 };
  if (preview.matchKey === null || preview.tracks.length < 2) return preview;
  const buyers = await trackBuyerCounts(db, preview.matchKey);
  return { ...preview, startIndex: previewStartIndex(preview.tracks, buyers, preview.startIndex) };
}

/**
 * The preview an item card on someone's profile plays (decisions §69). A track's card links to
 * its album, so only that track is kept; an album starts at the track the card shows.
 */
export async function getCardPreview(
  db: CraterDb,
  fetchers: { fetchJson: FetchJson; fetchText: FetchText },
  url: string,
  card: FanCardPlay,
): Promise<ReleasePreview> {
  const preview = await getReleasePreview(db, fetchers, url, 'first', card);
  if (!isAlbumKey(card.itemKey)) {
    const tracks = preview.tracks.filter((track) => track.itemKey === card.itemKey);
    return { ...preview, tracks };
  }
  const start = preview.tracks.findIndex((track) => track.itemKey === card.startTrack);
  return { ...preview, startIndex: Math.max(0, start) };
}

async function fetchPreview(
  db: CraterDb,
  { fetchJson, fetchText }: { fetchJson: FetchJson; fetchText: FetchText },
  url: string,
  card?: FanCardPlay,
): Promise<FetchedPreview> {
  if (isBandcampUrl(url)) return fetchReleasePreview(fetchText, url);
  if (card) return fetchApiReleasePreview(fetchJson, card.bandId, card.itemKey);
  const item = (await itemsAtUrls(db, [url])).find((candidate) => candidate.url === url);
  if (!item) throw new BlockedHostError(url, 'its seller is unknown');
  return fetchApiReleasePreview(fetchJson, item.bandId, item.itemKey);
}
