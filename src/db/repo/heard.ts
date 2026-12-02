import type { ItemKey } from '../../bandcamp';
import { addHeardTrack, allTracksHeard, type HeardSource } from '../../shared/heard';
import type { CraterDb } from '../schema';

/**
 * Marks a release heard. A track of an album marks the album, when its record says so, since
 * rows are keyed by matchKey. Marking again keeps the first time and source.
 */
export async function markHeard(
  db: CraterDb,
  itemKey: ItemKey,
  source: HeardSource,
  now: number,
): Promise<void> {
  await db.transaction('rw', [db.items, db.heard], async () => {
    const matchKey = (await db.items.get(itemKey))?.albumKey ?? itemKey;
    if (!(await db.heard.get(matchKey))) await db.heard.put({ matchKey, heardAt: now, source });
  });
}

/**
 * Records one heard track of a release, and marks the release heard once all its tracks are.
 * Returns whether it's heard now. Progress is dropped once it is.
 */
export async function markTrackHeard(
  db: CraterDb,
  matchKey: ItemKey,
  trackKey: string,
  trackCount: number | null,
  source: HeardSource,
  now: number,
): Promise<boolean> {
  return db.transaction('rw', [db.heard, db.heardTracks], async () => {
    if (await db.heard.get(matchKey)) return true;
    const progress = addHeardTrack(await db.heardTracks.get(matchKey), trackKey, trackCount);
    if (!allTracksHeard(progress)) {
      await db.heardTracks.put({ matchKey, ...progress });
      return false;
    }
    await db.heardTracks.delete(matchKey);
    await db.heard.put({ matchKey, heardAt: now, source });
    return true;
  });
}

/** Unmarking starts the release over, tracks included. */
export async function unmarkHeard(db: CraterDb, matchKey: ItemKey): Promise<void> {
  await db.transaction('rw', [db.heard, db.heardTracks], async () => {
    await db.heard.delete(matchKey);
    await db.heardTracks.delete(matchKey);
  });
}

export async function heardKeys(db: CraterDb): Promise<Set<ItemKey>> {
  return new Set(await db.heard.toCollection().primaryKeys());
}
