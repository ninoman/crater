// Everything Crater Wrapped reads for one year (decisions §44), as stored rows. The worker maps
// them into the scorers' input; nothing here knows about slides.

import { type ItemKey, keyToNumber } from '../../bandcamp';
import type {
  BandReleaseRecord,
  CrateMateRecord,
  CraterDb,
  FanRecord,
  FollowingRecord,
  HeardRecord,
  ItemRecord,
  OwnershipRecord,
  PurchaseRecord,
} from '../schema';
import { recentBandReleases } from './bandReleases';
import { countReadFans } from './fans';
import { type HiddenSets, hiddenSets } from './hidden';
import { getItems } from './items';
import { fanRows, matchRows } from './ownershipStore';
import { purchasesOf } from './purchases';
import { listedReleases } from './releaseSupporters';
import { multiArtistSellers } from './sellers';

export interface WrappedCrateMateRows {
  record: CrateMateRecord;
  fan: FanRecord;
  /** Their distinct releases (keyToNumber), sorted, with the newest purchase time of each. */
  matchIds: Float64Array;
  matchTimes: Float64Array;
}

export interface WrappedRows {
  /** Your collection and wishlist rows, every year. */
  own: OwnershipRecord[];
  items: Map<ItemKey, ItemRecord>;
  /** Selling accounts of your items that sell several artists: labels (decisions §22). */
  labelSellers: Set<number>;
  purchases: PurchaseRecord[];
  /** Crate mates from both leaderboards, once each. */
  crateMates: WrappedCrateMateRows[];
  heard: HeardRecord[];
  /** Accounts you follow now. */
  follows: FollowingRecord[];
  /** Releases of followed bands released or first seen from the year's start on. */
  followReleases: BandReleaseRecord[];
  /** Your own tag names per item. */
  ownTags: Map<ItemKey, string[]>;
  /**
   * Other fans' purchase times (0 when unknown) of this year's buys, only for releases whose every
   * owner Crater has read: elsewhere a buyer's place would be a guess (decisions §18).
   */
  otherBuyers: Map<ItemKey, number[]>;
  crowd: { fans: number; collections: number };
  hidden: HiddenSets;
}

const yearStart = (year: number) => new Date(year, 0, 1).getTime();

export async function loadWrappedRows(
  db: CraterDb,
  fanId: number,
  year: number,
): Promise<WrappedRows> {
  const own = await fanRows(db, fanId);
  const [items, purchases, crateMates, heard, follows, followReleases, ownTags, crowd, hidden] =
    await Promise.all([
      getItems(
        db,
        own.map((row) => row.itemKey),
      ),
      purchasesOf(db, fanId),
      crateMateRows(db),
      db.heard.toArray(),
      db.following.filter((row) => !row.unfollowed).toArray(),
      recentBandReleases(db, yearStart(year)),
      ownTagNames(db),
      Promise.all([db.fans.count(), countReadFans(db)]).then(([fans, collections]) => ({
        fans,
        collections,
      })),
      hiddenSets(db),
    ]);
  const [labelSellers, otherBuyers] = await Promise.all([
    multiArtistSellers(db, [...items.values()]),
    otherBuyersOf(db, fanId, thisYearsBuys(own, items, year)),
  ]);
  return {
    own,
    items,
    labelSellers,
    purchases,
    crateMates,
    heard,
    follows,
    followReleases,
    ownTags,
    otherBuyers,
    crowd,
    hidden,
  };
}

function thisYearsBuys(
  own: readonly OwnershipRecord[],
  items: ReadonlyMap<ItemKey, ItemRecord>,
  year: number,
): { matchKey: ItemKey; owners: number }[] {
  const from = yearStart(year);
  const to = yearStart(year + 1);
  return own.flatMap((row) => {
    const owners = items.get(row.itemKey)?.supporterCount;
    const dated = row.addedAt !== null && row.addedAt >= from && row.addedAt < to;
    return row.source === 'collection' && dated && owners
      ? [{ matchKey: row.matchKey, owners }]
      : [];
  });
}

async function otherBuyersOf(
  db: CraterDb,
  fanId: number,
  buys: readonly { matchKey: ItemKey; owners: number }[],
): Promise<Map<ItemKey, number[]>> {
  const owners = await Promise.all(buys.map((buy) => matchRows(db, buy.matchKey)));
  const read = new Map<ItemKey, number[]>();
  buys.forEach((buy, i) => {
    const fans = [...new Set((owners[i] ?? []).map((row) => row.fanId))];
    if (fans.length >= buy.owners)
      read.set(
        buy.matchKey,
        fans.filter((id) => id !== fanId),
      );
  });
  const fanIds = [...new Set([...read.values()].flat())];
  const lists = new Map(
    (await db.fanMatches.bulkGet(fanIds)).flatMap((record) =>
      record ? [[record.fanId, record] as const] : [],
    ),
  );
  const times = new Map<ItemKey, number[]>();
  for (const [matchKey, fans] of read) {
    const matchId = keyToNumber(matchKey);
    times.set(
      matchKey,
      fans.map((id) => {
        const list = lists.get(id);
        return list ? (timeOf(list.matchIds, list.matchTimes, matchId) ?? 0) : 0;
      }),
    );
  }
  return times;
}

/** The time under `id` in a sorted id list, by binary search. */
function timeOf(ids: Float64Array, times: Float64Array, id: number): number | undefined {
  let low = 0;
  let high = ids.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const at = ids[mid] as number;
    if (at === id) return times[mid];
    if (at < id) low = mid + 1;
    else high = mid - 1;
  }
  return undefined;
}

async function crateMateRows(db: CraterDb): Promise<WrappedCrateMateRows[]> {
  const [top, lately] = await Promise.all([db.crateMates.toArray(), db.latelyCrateMates.toArray()]);
  // The lately board's row wins: it holds the fresher `lately`.
  const records = new Map([...top, ...lately].map((record) => [record.fanId, record]));
  const fanIds = [...records.keys()];
  const [fans, lists] = await Promise.all([db.fans.bulkGet(fanIds), db.fanMatches.bulkGet(fanIds)]);
  return fanIds.flatMap((fanId, i) => {
    const fan = fans[i];
    const list = lists[i];
    const record = records.get(fanId);
    return fan && list && record
      ? [{ record, fan, matchIds: list.matchIds, matchTimes: list.matchTimes }]
      : [];
  });
}

async function ownTagNames(db: CraterDb): Promise<Map<ItemKey, string[]>> {
  const [tags, itemTags] = await Promise.all([db.tags.toArray(), db.itemTags.toArray()]);
  const names = new Map(tags.map((tag) => [tag.id, tag.name]));
  return new Map(
    itemTags.map((row) => [
      row.itemKey,
      row.tagIds.flatMap((id) => {
        const name = names.get(id);
        return name ? [name] : [];
      }),
    ]),
  );
}

export interface TagRead {
  itemKey: ItemKey;
  url: string;
  addedAt: number;
}

/**
 * Your buys from `from` on whose release page was never read, so their tags are unknown. A
 * release with a supporter list was read with it, from before items marked it.
 */
export async function unreadBuysSince(
  db: CraterDb,
  fanId: number,
  from: number,
): Promise<TagRead[]> {
  const rows = (await fanRows(db, fanId)).filter(
    (row) => row.source === 'collection' && row.addedAt !== null && row.addedAt >= from,
  );
  const keys = rows.map((row) => row.itemKey);
  const [items, listed] = await Promise.all([getItems(db, keys), listedReleases(db, keys)]);
  return rows.flatMap((row) => {
    const item = items.get(row.itemKey);
    if (!item || item.tagsRead || item.tags.length > 0 || listed.has(row.itemKey)) return [];
    return [{ itemKey: row.itemKey, url: item.url, addedAt: row.addedAt ?? 0 }];
  });
}
