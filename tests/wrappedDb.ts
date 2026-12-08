// A small synthetic Wrapped year in a real (fake-indexeddb) database, for the repository, builder
// and message tests. Times are local noon, so calendar days don't move with the test machine's zone.

import type { Table } from 'dexie';
import type { ItemKey } from '../src/bandcamp';
import {
  buildMatchIndex,
  type CraterDb,
  type FanRecord,
  type ItemRecord,
  type OwnershipRecord,
  type PurchaseRecord,
} from '../src/db';
import { storedRows } from './perf/stored';

export const YEAR = 2026;
export const ME = 1;
export const NOW = new Date(YEAR, 11, 6, 12).getTime();
export const on = (month: number, day: number, year = YEAR) =>
  new Date(year, month, day, 12).getTime();

export function item(id: number, fields: Partial<ItemRecord> = {}): ItemRecord {
  return {
    itemKey: `a${id}`,
    albumKey: null,
    title: `Release ${id}`,
    artist: `Artist ${id}`,
    bandId: 700 + id,
    label: null,
    labelId: null,
    url: `https://artist${id}.bandcamp.com/album/r${id}`,
    artId: id,
    tags: [],
    supporterCount: 40,
    compilation: false,
    ...fields,
  };
}

export const own = (
  fanId: number,
  itemKey: ItemKey,
  addedAt: number | null,
  source: OwnershipRecord['source'] = 'collection',
): OwnershipRecord => ({ fanId, itemKey, matchKey: itemKey, source, addedAt });

export function fan(fanId: number): FanRecord {
  return {
    fanId,
    username: `fan${fanId}`,
    name: `Fan ${fanId}`,
    imageId: null,
    collectionSize: null,
    scannedItems: 0,
    collectionFetchedAt: 0,
    status: 'done',
    lastSeenAt: 0,
  };
}

export function purchase(saleItemId: number, fields: Partial<PurchaseRecord> = {}): PurchaseRecord {
  return {
    saleItemId,
    fanId: ME,
    itemKey: null,
    kind: 'album',
    paid: 8,
    currency: 'EUR',
    paidAt: on(5, 1),
    sellerBandId: 1,
    sellerName: 'Seller',
    gift: false,
    preorder: false,
    subscription: false,
    refunded: 0,
    ownersAtPurchase: null,
    ...fields,
  };
}

/** Writes items and ownership rows in their stored shape, with the match index. */
export async function putOwned(
  db: CraterDb,
  items: ItemRecord[],
  rows: OwnershipRecord[],
): Promise<void> {
  const stored = storedRows(items, rows);
  const index = buildMatchIndex(rows);
  for (const [table, records] of [
    [db.items, stored.items],
    [db.bands, stored.bands],
    [db.fanOwnership, stored.fanOwnership],
    [db.matchOwnership, stored.matchOwnership],
    [db.fanMatches, index.fanMatches],
    [db.matchOwners, index.matchOwners],
  ] as const) {
    await (table as Table).bulkPut(records);
  }
}

/**
 * Fourteen buys this year (four from label 600's account, two on label 900), two last year, a
 * wishlist item heard in Crater's player, a hidden buy, two other fans, a follow and its release.
 */
export async function seedYear(db: CraterDb): Promise<void> {
  const items = [
    ...[1, 2, 3, 4].map((id) =>
      item(id, { bandId: 500, artist: 'Artist A', tags: ['ambient', 'drone'], genreId: 3 }),
    ),
    ...[5, 6, 7, 8].map((id) =>
      item(id, { bandId: 600, artist: id % 2 ? 'X' : 'Y', tags: ['techno'], genreId: 10 }),
    ),
    ...[9, 10].map((id) =>
      item(id, { label: 'Lbl', labelId: 900, tags: ['dub techno'], genreId: 10 }),
    ),
    ...[11, 12, 13, 14].map((id) => item(id, { supporterCount: 3 + id, genreId: 23 })),
    item(20),
    item(21),
    item(30, { tags: ['ambient'] }),
    item(99),
  ];
  // a1 has 3 owners, all read: fan 3 bought it before you, fan 2 after.
  items[0] = { ...items[0], supporterCount: 3 } as ItemRecord;
  const rows: OwnershipRecord[] = [
    ...Array.from({ length: 14 }, (_, i) => own(ME, `a${i + 1}`, on(i % 12, 3 + i))),
    own(ME, 'a20', on(3, 1, YEAR - 1)),
    own(ME, 'a21', on(8, 1, YEAR - 1)),
    own(ME, 'a30', on(2, 1), 'wishlist'),
    own(ME, 'a99', on(6, 1)),
    own(3, 'a1', on(0, 1)),
    ...[1, 2, 3, 4, 5, 6].map((id) => own(2, `a${id}`, on(id, 20))),
  ];
  await putOwned(db, items, rows);
  await db.me.put({
    id: 'self',
    fanId: ME,
    username: 'me',
    syncedAt: NOW - 1000,
    purchasesRead: true,
  });
  await db.fans.bulkPut([fan(ME), fan(2), fan(3)]);
  await db.purchases.bulkPut([
    ...Array.from({ length: 14 }, (_, i) =>
      purchase(i + 1, {
        itemKey: `a${i + 1}`,
        paidAt: on(i % 12, 3 + i),
        sellerBandId: i < 4 ? 500 : i < 8 ? 600 : 700 + i + 1,
        sellerName: i < 4 ? 'Artist A' : i < 8 ? 'Label Six' : `Artist ${i + 1}`,
        ...(i >= 4 && i < 8 ? { currency: 'USD', paid: 10 } : {}),
      }),
    ),
    purchase(50, { kind: 'gift-card', paid: 20 }),
    purchase(51, { kind: 'other', paid: 5 }),
    purchase(52, { itemKey: 'a99', sellerBandId: 799 }),
  ]);
  const mate = {
    fanId: 2,
    overlap: 6,
    jaccard: 0.3,
    score: 1,
    labelCluster: false,
    lately: 0.5,
    yearAgo: null,
    latelyOverlap: 6,
    computedAt: NOW,
  };
  await db.crateMates.put({ ...mate, lately: null });
  await db.latelyCrateMates.put(mate);
  await db.heard.put({ matchKey: 'a30', heardAt: on(1, 20), source: 'preview' });
  await db.following.put({
    kind: 'band',
    id: 500,
    name: 'Artist A',
    url: 'https://artista.bandcamp.com',
    imageId: null,
    location: 'Berlin, Germany',
    followedAt: on(1, 1),
    tagIds: [],
    unfollowed: false,
  });
  await db.bandReleases.put({
    bandId: 500,
    itemKey: 'a40',
    sellerId: 500,
    title: 'New One',
    artist: 'Artist A',
    artId: 40,
    releasedAt: on(4, 1),
    firstSeenAt: on(4, 2),
    baseline: false,
    url: 'https://artista.bandcamp.com/album/new-one',
    albumKey: null,
    preorder: false,
  });
  const tagId = await db.tags.add({ name: 'Favs', nameKey: 'favs' });
  await db.itemTags.put({ itemKey: 'a1', tagIds: [tagId] });
  await db.hides.put({ kind: 'release', key: 'a99', hiddenAt: NOW });
}
