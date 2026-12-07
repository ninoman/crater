// Every read and write of ownership rows (decisions §27). They live packed in `fanOwnership`, with
// `matchOwnership` standing in for the old `matchKey` index.

import { type ItemKey, keyToNumber } from '../../bandcamp';
import {
  addMatchDeltas,
  applyMatchDelta,
  type MatchDelta,
  type MatchEntry,
  packFan,
  sameRows,
  sortRows,
  unpackFan,
  unpackMatch,
} from '../packedOwnership';
import type { CraterDb, OwnershipRecord } from '../schema';

/** The tables every ownership read or write needs in its transaction. */
export function ownershipTables(db: CraterDb) {
  return [db.fanOwnership, db.matchOwnership];
}

async function rowsOf(
  db: CraterDb,
  fanIds: readonly number[],
): Promise<Map<number, OwnershipRecord[]>> {
  const records = await db.fanOwnership.bulkGet([...fanIds]);
  return new Map(
    fanIds.map((fanId, i) => {
      const record = records[i];
      return [fanId, record ? unpackFan(record) : []];
    }),
  );
}

/** Every row of a fan's, collection and wishlist, in itemKey order. */
export async function fanRows(db: CraterDb, fanId: number): Promise<OwnershipRecord[]> {
  const record = await db.fanOwnership.get(fanId);
  return record ? unpackFan(record) : [];
}

/** A fan's rows for these items, in order; undefined where they have none. */
export async function fanRowsFor(
  db: CraterDb,
  fanId: number,
  itemKeys: readonly ItemKey[],
): Promise<(OwnershipRecord | undefined)[]> {
  const byKey = new Map((await fanRows(db, fanId)).map((row) => [row.itemKey, row]));
  return itemKeys.map((key) => byKey.get(key));
}

/**
 * The collection rows under a matchKey, in `[fanId+itemKey]` order: track buyers and album buyers
 * alike. Wishlists aren't included.
 */
export async function matchRows(db: CraterDb, matchKey: ItemKey): Promise<MatchEntry[]> {
  const record = await db.matchOwnership.get(keyToNumber(matchKey));
  return record ? unpackMatch(record) : [];
}

/** Edits a fan's rows in place, keyed by itemKey. */
export type RowEdit = (rows: Map<ItemKey, OwnershipRecord>, fanId: number) => void;

/**
 * Applies `edit` to each fan's rows and stores what changed. Returns the new rows of the fans
 * that changed, for the match index refresh. Call inside a write transaction over
 * ownershipTables.
 */
export async function editFans(
  db: CraterDb,
  fanIds: Iterable<number>,
  edit: RowEdit,
): Promise<Map<number, OwnershipRecord[]>> {
  const ids = [...new Set(fanIds)];
  const changed = new Map<number, OwnershipRecord[]>();
  if (ids.length === 0) return changed;
  const before = await rowsOf(db, ids);
  for (const fanId of ids) {
    const rows = before.get(fanId) ?? [];
    const edited = new Map(rows.map((row) => [row.itemKey, row]));
    edit(edited, fanId);
    const after = sortRows([...edited.values()]);
    if (!sameRows(rows, after)) changed.set(fanId, after);
  }
  await writePacked(db, before, changed);
  return changed;
}

/** Stores fans' new rows packed, and moves their entries in the matchKey lists. */
async function writePacked(
  db: CraterDb,
  before: Map<number, OwnershipRecord[]>,
  after: Map<number, OwnershipRecord[]>,
): Promise<void> {
  if (after.size === 0) return;
  const deltas = new Map<number, MatchDelta>();
  const put = [];
  const emptied: number[] = [];
  for (const [fanId, rows] of after) {
    addMatchDeltas(fanId, before.get(fanId) ?? [], rows, deltas);
    const record = packFan(fanId, rows);
    if (record) put.push(record);
    else emptied.push(fanId);
  }
  await db.fanOwnership.bulkPut(put);
  await db.fanOwnership.bulkDelete(emptied);

  const ids = [...deltas.keys()];
  const current = await db.matchOwnership.bulkGet(ids);
  const lists = [];
  const gone: number[] = [];
  for (const [i, matchId] of ids.entries()) {
    const list = applyMatchDelta(matchId, current[i], deltas.get(matchId) as MatchDelta);
    if (list) lists.push(list);
    else gone.push(matchId);
  }
  await db.matchOwnership.bulkPut(lists);
  await db.matchOwnership.bulkDelete(gone);
}
