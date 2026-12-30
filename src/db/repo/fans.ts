import type { ItemKey, Supporter } from '../../bandcamp';
import { fanFromSupporter } from '../mappers';
import type { CraterDb, FanRecord, FanStatus } from '../schema';
import { editFans, ownershipTables } from './ownershipStore';
import { refreshFanMatches } from './matchIndex';
import { bumpScanYear } from './wrappedRecords';

const FULLY_READ: FanStatus[] = ['done', 'partial'];
const READ: FanStatus[] = [...FULLY_READ, 'quick'];

/**
 * Fans whose collection we've read, if only the quick read. Private and failed fans own
 * nothing we can see.
 */
export function collectionRead(status: FanStatus | undefined): boolean {
  return status !== undefined && READ.includes(status);
}

/**
 * Fans read from the newest item on: what crate mates compare. A quick read is 100 items from one
 * moment, too narrow a sample of their taste.
 */
export function collectionFullyRead(status: FanStatus | undefined): boolean {
  return status !== undefined && FULLY_READ.includes(status);
}

/**
 * Records fans seen in a supporter list. New fans start `queued`; known fans only get their
 * name, avatar and last-seen time refreshed, keeping their scan state.
 */
export async function upsertSupporterFans(
  db: CraterDb,
  supporters: Supporter[],
  now: number,
): Promise<FanRecord[]> {
  let discovered = 0;
  const records = await db.transaction('rw', db.fans, async () => {
    const existing = await db.fans.bulkGet(supporters.map((s) => s.fanId));
    discovered = existing.filter((fan) => !fan).length;
    const records = supporters.map((supporter, i): FanRecord => {
      const fresh = fanFromSupporter(supporter, now);
      const old = existing[i];
      return old
        ? {
            ...old,
            username: fresh.username,
            name: fresh.name,
            imageId: fresh.imageId,
            lastSeenAt: now,
          }
        : fresh;
    });
    await db.fans.bulkPut(records);
    return records;
  });
  if (discovered > 0) await bumpScanYear(db, now, { fansDiscovered: discovered });
  return records;
}

/** How many fans' collections we've fully read: the pool crate mates draw from. */
export async function countReadFans(db: CraterDb): Promise<number> {
  // One indexed count per status: `anyOf` steps a cursor fan by fan, a minute for 20k in tests.
  const counts = await Promise.all(
    FULLY_READ.map((status) => db.fans.where('status').equals(status).count()),
  );
  return counts.reduce((sum, n) => sum + n, 0);
}

export function getFan(db: CraterDb, fanId: number): Promise<FanRecord | undefined> {
  return db.fans.get(fanId);
}

export async function getFans(db: CraterDb, fanIds: number[]): Promise<(FanRecord | undefined)[]> {
  return db.fans.bulkGet(fanIds);
}

/**
 * Ends a fan's scan. Every outcome but `error` counts as a fresh read, so the fan isn't
 * fetched again for a while. Only a full read tells us the collection size.
 */
export async function finishFanScan(
  db: CraterDb,
  fanId: number,
  status: Exclude<FanStatus, 'queued' | 'quick'>,
  scannedItems: number,
  now: number,
): Promise<void> {
  if (status === 'error') {
    await db.fans.update(fanId, { status, lastSeenAt: now });
    return;
  }
  await db.fans.update(fanId, {
    status,
    lastSeenAt: now,
    scannedItems,
    collectionFetchedAt: now,
    ...(status === 'done' ? { collectionSize: scannedItems } : {}),
  });
  await bumpScanYear(db, now, { fansScanned: 1 });
}

/**
 * A quick read is in (decisions §12). Not a fresh read: the full scan is still queued, and if
 * it's lost the fan is queued again the next time a release lists them.
 */
export async function markQuickRead(
  db: CraterDb,
  fanId: number,
  scannedItems: number,
  now: number,
): Promise<void> {
  await db.fans.update(fanId, { status: 'quick', scannedItems, lastSeenAt: now });
}

/** What a fan's profile page told us (pass 1, decisions §12). */
export async function saveFanProfile(
  db: CraterDb,
  fanId: number,
  profile: Pick<FanRecord, 'itemCount' | 'inCommon'>,
  now: number,
): Promise<void> {
  const { itemCount, inCommon } = profile;
  await db.fans.update(fanId, { itemCount, inCommon, profiledAt: now });
}

/**
 * Bandcamp's in-common counts for a release's supporters whose profile was read signed in,
 * with their collection sizes.
 */
export async function profiledSupporters(
  db: CraterDb,
  releaseKey: ItemKey,
): Promise<{ inCommon: number; itemCount: number }[]> {
  const list = await db.releaseSupporters.get(releaseKey);
  if (!list) return [];
  const fans = await db.fans.bulkGet(list.fanIds);
  return fans.flatMap((fan) =>
    fan?.inCommon != null && fan.itemCount !== undefined
      ? [{ inCommon: fan.inCommon, itemCount: fan.itemCount }]
      : [],
  );
}

/** How many releases your collection holds, as one side of the in-common ratio. */
export async function collectionMatchCount(db: CraterDb, fanId: number): Promise<number> {
  return (await db.fanMatches.get(fanId))?.matchIds.length ?? 0;
}

/** Fans whose scan has ended, whatever the outcome. */
export async function countScannedFans(db: CraterDb): Promise<number> {
  // Two native counts: Dexie counts a noneOf() range by stepping a cursor over every fan.
  const [all, queued] = await Promise.all([
    db.fans.count(),
    db.fans.where('status').equals('queued').count(),
  ]);
  return all - queued;
}

/**
 * Fans forgotten per transaction. Each one locks the ownership tables, and an opened release page
 * needs about ten turns at them, so 100 fully read fans (3 to 6 s) kept its list loading
 * for more than 50 s.
 */
const FORGET_BATCH = 5;

/**
 * Forgets fans last seen before `before`, with their ownership rows, match-index entries,
 * crate mate rows and queued scans. Fans in `keep` are never forgotten. Returns how many went.
 */
export async function forgetFansNotSeenSince(
  db: CraterDb,
  before: number,
  keep: ReadonlySet<number>,
): Promise<number> {
  // Keys only, read once: paging by index would refetch the kept fans at the head every round.
  const expired = (await db.fans.where('lastSeenAt').below(before).primaryKeys()).filter(
    (fanId) => !keep.has(fanId),
  );
  let forgotten = 0;
  for (let start = 0; start < expired.length; start += FORGET_BATCH) {
    const batch = expired.slice(start, start + FORGET_BATCH);
    const startedAt = Date.now();
    await db.transaction(
      'rw',
      [
        db.fans,
        ...ownershipTables(db),
        db.fanMatches,
        db.matchOwners,
        db.crateMates,
        db.latelyCrateMates,
        db.queue,
      ],
      async () => {
        // A supporter list or scan may have seen them again since the keys were read.
        const ids = (await db.fans.bulkGet(batch)).flatMap((fan) =>
          fan && fan.lastSeenAt < before ? [fan.fanId] : [],
        );
        if (ids.length === 0) return;
        await editFans(db, ids, (rows) => rows.clear());
        // With no rows left, this drops their lists and lowers the owner counts.
        await refreshFanMatches(db, new Map(ids.map((fanId) => [fanId, []])));
        await db.crateMates.bulkDelete(ids);
        await db.latelyCrateMates.bulkDelete(ids);
        await db.queue
          .where('[kind+target]')
          .anyOf(ids.map((fanId) => ['fan', `${fanId}`]))
          .delete();
        await db.fans.bulkDelete(ids);
        forgotten += ids.length;
      },
    );
    // Rests as long as it worked, so an open page gets the database at least half the time.
    const rest = Date.now() - startedAt;
    await new Promise((resolve) => setTimeout(resolve, rest));
  }
  return forgotten;
}

/**
 * A latest read reached what the last read saw (decisions §11). The fan counts as freshly read
 * and keeps their status; `added` purchases join what was scanned, and the collection size when
 * it was known.
 */
export async function finishLatestRead(
  db: CraterDb,
  fanId: number,
  added: number,
  now: number,
): Promise<void> {
  await db.fans
    .where('fanId')
    .equals(fanId)
    .modify((fan) => {
      fan.collectionFetchedAt = now;
      fan.lastSeenAt = now;
      fan.scannedItems += added;
      if (fan.collectionSize !== null) fan.collectionSize += added;
    });
}
