// Records kept now for Crater Wrapped 2027, with nothing shown yet (decisions §44).

import type { ItemKey } from '../../bandcamp';
import type { CraterDb, ListActionRecord, ScanYearRecord, WishlistMarkRecord } from '../schema';

/** Keeps since when these releases were on your wishlist. An earlier mark wins. */
export async function keepWishlistMarks(
  db: CraterDb,
  fanId: number,
  marks: readonly { itemKey: ItemKey; since: number }[],
): Promise<void> {
  if (marks.length === 0) return;
  await db.transaction('rw', db.wishlistMarks, async () => {
    const old = await db.wishlistMarks.bulkGet(marks.map((m) => [fanId, m.itemKey]));
    const rows = marks.map(
      (mark, i): WishlistMarkRecord => ({
        fanId,
        itemKey: mark.itemKey,
        since: Math.min(mark.since, old[i]?.since ?? Infinity),
      }),
    );
    await db.wishlistMarks.bulkPut(rows);
  });
}

export function wishlistMarksOf(db: CraterDb, fanId: number): Promise<WishlistMarkRecord[]> {
  return db.wishlistMarks.where('[fanId+itemKey]').between([fanId, ''], [fanId, '￿']).toArray();
}

export type ScanCounter = Exclude<keyof ScanYearRecord, 'year'>;

/** Adds to this year's scan counters (local calendar year). */
export async function bumpScanYear(
  db: CraterDb,
  now: number,
  counts: Partial<Record<ScanCounter, number>>,
): Promise<void> {
  const year = new Date(now).getFullYear();
  await db.transaction('rw', db.scanYears, async () => {
    const row: ScanYearRecord = (await db.scanYears.get(year)) ?? {
      year,
      requests: 0,
      fansDiscovered: 0,
      fansScanned: 0,
      releasesScanned: 0,
    };
    for (const [counter, n] of Object.entries(counts) as [ScanCounter, number][]) {
      row[counter] += n;
    }
    await db.scanYears.put(row);
  });
}

export function getScanYear(db: CraterDb, year: number): Promise<ScanYearRecord | undefined> {
  return db.scanYears.get(year);
}

export async function recordListAction(
  db: CraterDb,
  action: Omit<ListActionRecord, 'id'>,
): Promise<void> {
  await db.listActions.add(action as ListActionRecord);
}

/** List actions from `from` on, oldest first. */
export function listActionsSince(db: CraterDb, from: number): Promise<ListActionRecord[]> {
  return db.listActions.where('at').aboveOrEqual(from).toArray();
}
