// Reads a release's preview tracks: from its page, or the mobile API on a custom domain (§5).

import {
  fetchApiReleasePreview,
  fetchReleasePreview,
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
): Promise<ReleasePreview> {
  const preview = await fetchPreview(db, fetchers, url);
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

async function fetchPreview(
  db: CraterDb,
  { fetchJson, fetchText }: { fetchJson: FetchJson; fetchText: FetchText },
  url: string,
): Promise<FetchedPreview> {
  if (isBandcampUrl(url)) return fetchReleasePreview(fetchText, url);
  const item = (await itemsAtUrls(db, [url])).find((candidate) => candidate.url === url);
  if (!item) throw new BlockedHostError(url, 'its seller is unknown');
  return fetchApiReleasePreview(fetchJson, item.bandId, item.itemKey);
}
