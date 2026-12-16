// Profile pictures for Wrapped's labels (decisions §44): the picture you already have from
// following the account, else the one its band_details names.

import { bandImageUrl, type FetchJson, fetchDiscography } from '../../bandcamp';
import { type CraterDb, followedBandImages, setItemReleaseDates } from '../../db';
import { logStepError } from '../errorLog';

/** At most this many accounts per ask: the slide shows five. */
const MAX_BANDS = 5;

/**
 * A handler that answers each band id with its profile picture's URL, or null. Only accounts you
 * don't follow cost a request, and each answer is kept for the worker's life.
 * shortcut: the cache is in memory, so a restarted worker asks again (≤ 5 requests per Wrapped
 * play); store it with the band if the requests ever show up.
 */
export function bandImages(db: CraterDb, fetchJson: FetchJson) {
  const looked = new Map<number, number | null>();
  return async (bandIds: readonly number[]) => {
    const ids = [...new Set(bandIds)].slice(0, MAX_BANDS);
    const followed = await followedBandImages(db, ids);
    return Promise.all(
      ids.map(async (bandId) => {
        let imageId = followed.get(bandId) ?? looked.get(bandId);
        if (imageId === undefined) {
          imageId = await fetchDiscography(fetchJson, bandId).then(
            async (band) => {
              // The same response dates the band's releases: keep them (decisions §62).
              await setItemReleaseDates(
                db,
                new Map(band.releases.map((r) => [r.itemKey, r.releasedAt])),
              );
              return band.imageId;
            },
            (error: unknown) => {
              console.warn('crater: no picture for band', bandId, error);
              void logStepError('wrapped-band-images', error);
              return null;
            },
          );
          looked.set(bandId, imageId);
        }
        return { bandId, url: imageId === null ? null : bandImageUrl(imageId) };
      }),
    );
  };
}
