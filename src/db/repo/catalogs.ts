// Cached reads of artists' and labels' catalogues (decisions §60).

import type { CatalogRecord } from '../../shared/catalog';
import type { CraterDb } from '../schema';
import { normalizeName } from '../../shared/names';

/** The records of these sources read after `after`, by source. */
export async function getCatalogsReadAfter(
  db: CraterDb,
  sources: readonly string[],
  after: number,
): Promise<Map<string, CatalogRecord>> {
  const rows = await db.catalogs.bulkGet([...sources]);
  return new Map(
    rows.flatMap((row) => (row && row.readAt > after ? [[row.source, row] as const] : [])),
  );
}

export async function putCatalog(db: CraterDb, record: CatalogRecord): Promise<void> {
  await db.catalogs.put(record);
}

/** Drops reads older than `before`. Returns how many went. */
export function forgetCatalogsReadBefore(db: CraterDb, before: number): Promise<number> {
  return db.catalogs.where('readAt').below(before).delete();
}

/**
 * Of these accounts, the ones our data ties to the artist: you follow them (decisions §16), or
 * a stored item they sell names this artist. Evidence for telling same-named artists apart.
 */
export async function bandsTiedToArtist(
  db: CraterDb,
  bandIds: readonly number[],
  artist: string,
): Promise<Set<number>> {
  const name = normalizeName(artist);
  const followed = await db.following.bulkGet(bandIds.map((id): ['band', number] => ['band', id]));
  const tied = new Set(
    bandIds.filter((_, i) => followed[i] !== undefined && !followed[i]?.unfollowed),
  );
  for (const bandId of bandIds) {
    if (tied.has(bandId)) continue;
    const item = await db.items
      .where('bandId')
      .equals(bandId)
      .filter((row) => normalizeName(row.artist) === name)
      .first();
    if (item) tied.add(bandId);
  }
  return tied;
}
