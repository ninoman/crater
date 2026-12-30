// Reads what the crate mates scorer needs, as plain data, and stores the leaderboard it produces.

import { keyFromNumber, keyToNumber, type ItemKey } from '../../bandcamp';
import type { CraterDb, FanMatchesRecord, ItemFields, CrateMateRecord } from '../schema';
import { collectionFullyRead } from './fans';
import { fanRows, ownershipTables } from './ownershipStore';
import { getItemFields, itemFieldsWhere } from './items';

/** What rarity weighs a release by: Bandcamp's counts (album first) and the owners we've seen. */
export interface SupporterCounts {
  bandcampCounts: (number | null)[];
  knownOwners: number;
}

type MatchLists = Omit<FanMatchesRecord, 'fanId'>;

export interface CrateMateBasis {
  /** Your collection's sorted lists, and the album of each track in them. */
  mine: MatchLists & { albumOfTrack: Map<number, number> };
  counts: Map<number, SupporterCounts>;
  /** Label of every match id in the catalog of a label you own something from. */
  labelOf: Map<number, number>;
  /** Distinct match ids per label, for those same labels. */
  catalogSize: Map<number, number>;
  /** Your match ids with a record flagged as a compilation (decisions §17). */
  compilations: Set<number>;
}

/** A fan whose collection we've read, as the scorer takes it. */
export interface CrateMateCandidate extends MatchLists {
  fanId: number;
  /** The full collection size once known, else what we've scanned. */
  size: number;
}

/** label_id when collection pages gave one, else the selling account (decisions §3.3). */
function labelKey(item: ItemFields): number {
  return item.labelId ?? item.bandId;
}

const EMPTY = new Float64Array();
const NO_LISTS: MatchLists = {
  matchIds: EMPTY,
  trackIds: EMPTY,
  partialIds: EMPTY,
  matchTimes: EMPTY,
};

function matchId(item: ItemFields): number {
  return keyToNumber(item.albumKey ?? item.itemKey);
}

/** Your side of the comparison. Empty when you have no synced collection. */
export async function gatherCrateMateBasis(db: CraterDb, meFanId: number): Promise<CrateMateBasis> {
  const { labels, ...basis } = await db.transaction(
    'r',
    [...ownershipTables(db), db.fanMatches, db.matchOwners, db.items],
    async () => {
      const [list, rows] = await Promise.all([db.fanMatches.get(meFanId), fanRows(db, meFanId)]);
      const lists = list ?? NO_LISTS;
      const owned = rows.filter((row) => row.source === 'collection');
      const albumOfTrack = new Map<number, number>();
      for (const row of owned) {
        if (row.itemKey !== row.matchKey) {
          albumOfTrack.set(keyToNumber(row.itemKey), keyToNumber(row.matchKey));
        }
      }
      const keys = [...new Set(owned.flatMap((row) => [row.matchKey, row.itemKey]))];
      const [items, owners] = await Promise.all([
        getItemFields(db, keys),
        db.matchOwners.bulkGet([...lists.matchIds]),
      ]);
      const byKey = new Map<ItemKey, ItemFields>();
      for (const item of items) if (item) byKey.set(item.itemKey, item);

      // The album's own count first, even when you own only tracks of it: a track's buyers are a
      // small slice of the release's, and would make a popular album look rare.
      const counts = new Map<number, SupporterCounts>();
      lists.matchIds.forEach((id, i) => {
        const album = byKey.get(keyFromNumber(id));
        counts.set(id, {
          bandcampCounts: album ? [album.supporterCount] : [],
          knownOwners: owners[i]?.owners ?? 0,
        });
      });
      const labels = new Set<number>();
      const compilations = new Set<number>();
      for (const row of owned) {
        const item = byKey.get(row.itemKey);
        if (!item) continue;
        if (row.itemKey !== row.matchKey) {
          counts.get(keyToNumber(row.matchKey))?.bandcampCounts.push(item.supporterCount);
        }
        labels.add(labelKey(item));
        if (item.compilation) compilations.add(keyToNumber(row.matchKey));
      }

      const mine = {
        matchIds: lists.matchIds,
        trackIds: lists.trackIds,
        partialIds: lists.partialIds,
        matchTimes: lists.matchTimes,
        albumOfTrack,
      };
      return { mine, counts, labels, compilations };
    },
  );
  return { ...basis, ...(await labelCatalogs(db, labels)) };
}

/**
 * Each label's releases in the local DB, keyed by match id so tracks fold into albums. One label
 * at a time and outside the basis transaction: together they take seconds on a big database, and
 * a release page opening meanwhile would wait for them all.
 */
async function labelCatalogs(db: CraterDb, labels: ReadonlySet<number>) {
  const labelOf = new Map<number, number>();
  const catalogSize = new Map<number, number>();
  for (const label of labels) {
    const [byLabel, byBand] = await Promise.all([
      itemFieldsWhere(db, 'labelId', [label]),
      itemFieldsWhere(db, 'bandId', [label]),
    ]);
    const catalog = new Set<number>();
    for (const item of [...byLabel, ...byBand]) {
      if (labelKey(item) === label) catalog.add(matchId(item));
    }
    for (const id of catalog) if (!labelOf.has(id)) labelOf.set(id, label);
    catalogSize.set(label, catalog.size);
  }
  return { labelOf, catalogSize };
}

/**
 * Up to `limit` fans after `afterFanId` in fanId order, keeping those whose collection we've
 * read. `next` is where the following page starts, or null at the end.
 */
export async function readCrateMateCandidates(
  db: CraterDb,
  afterFanId: number,
  limit: number,
  meFanId: number,
): Promise<{ candidates: CrateMateCandidate[]; next: number | null }> {
  return db.transaction('r', [db.fanMatches, db.fans], async () => {
    const lists = await db.fanMatches.where('fanId').above(afterFanId).limit(limit).toArray();
    const fans = await db.fans.bulkGet(lists.map((list) => list.fanId));
    const candidates: CrateMateCandidate[] = [];
    lists.forEach((list, i) => {
      const fan = fans[i];
      if (!fan || fan.fanId === meFanId || !collectionFullyRead(fan.status)) return;
      candidates.push({
        fanId: fan.fanId,
        matchIds: list.matchIds,
        trackIds: list.trackIds,
        partialIds: list.partialIds,
        matchTimes: list.matchTimes,
        size: fan.collectionSize ?? fan.scannedItems,
      });
    });
    const last = lists.at(-1);
    return { candidates, next: lists.length === limit && last ? last.fanId : null };
  });
}

/** Swaps in both leaderboards at once, so they always come from the same pass. */
export async function replaceCrateMates(
  db: CraterDb,
  crateMates: CrateMateRecord[],
  latelyCrateMates: CrateMateRecord[],
): Promise<void> {
  await db.transaction('rw', [db.crateMates, db.latelyCrateMates], async () => {
    await Promise.all([db.crateMates.clear(), db.latelyCrateMates.clear()]);
    await db.crateMates.bulkPut(crateMates);
    await db.latelyCrateMates.bulkPut(latelyCrateMates);
  });
}

/** Every fan on either leaderboard. */
export async function crateMateFanIds(db: CraterDb): Promise<number[]> {
  const [allTime, lately] = await Promise.all([
    db.crateMates.toCollection().primaryKeys(),
    db.latelyCrateMates.toCollection().primaryKeys(),
  ]);
  return [...new Set([...allTime, ...lately])];
}

/** The leaderboard, best first. */
export function getCrateMates(db: CraterDb): Promise<CrateMateRecord[]> {
  return db.crateMates.orderBy('score').reverse().toArray();
}

/** The lately leaderboard, most in step first. */
export function getLatelyCrateMates(db: CraterDb): Promise<CrateMateRecord[]> {
  return db.latelyCrateMates.orderBy('lately').reverse().toArray();
}

/** Fans' match lists with purchase times, for showing what they bought last. Missing fans are left out. */
export async function getPurchaseLists(
  db: CraterDb,
  fanIds: readonly number[],
): Promise<Pick<FanMatchesRecord, 'fanId' | 'matchIds' | 'matchTimes'>[]> {
  const records = await db.fanMatches.bulkGet([...fanIds]);
  return records.flatMap((record) =>
    record
      ? [{ fanId: record.fanId, matchIds: record.matchIds, matchTimes: record.matchTimes }]
      : [],
  );
}
