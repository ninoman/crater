import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CollectionItem, ItemKey } from '../../bandcamp';
import { CraterDb, type ItemRecord } from '../schema';
import { putItems } from './items';
import { forgetOrphanedItems } from './orphanItems';
import { putOwnership } from './ownership';

function record(itemKey: ItemKey, albumKey: ItemKey | null = null): ItemRecord {
  return {
    itemKey,
    albumKey,
    title: 'Title',
    artist: 'Artist',
    bandId: 1,
    label: null,
    labelId: null,
    url: `https://artist.bandcamp.com/album/${itemKey}`,
    artId: null,
    tags: [],
    supporterCount: null,
    compilation: false,
  };
}

function owned(itemKey: ItemKey, albumKey: ItemKey | null = null): CollectionItem {
  return {
    ...record(itemKey, albumKey),
    purchaseKind: 'album',
    genreId: null,
    otherOwners: null,
    addedAt: null,
  };
}

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

describe('forgetOrphanedItems', () => {
  it('keeps every item something still points at and deletes the rest', async () => {
    const kept: ItemKey[] = [
      'a1', // another fan's collection
      't11', // a track of that album
      'a2', // your wishlist
      'a3', // tagged
      'a4', // in a stack you made
      'a5', // muted in a stack
      'a6', // heard
      'a7', // tracks of it heard
      'a8', // hidden
      'a9', // purchased
      'a10', // a wishlist mark
      'a12', // a list action
      'a13', // its supporter list was read
    ];
    const orphans: ItemKey[] = ['a20', 't21', 't22'];
    await putItems(db, [
      ...kept.map((key) => record(key, key === 't11' ? 'a1' : null)),
      record('a20'),
      record('t21', 'a20'),
      record('t22'),
    ]);
    await db.me.put({ id: 'self', fanId: 1, username: 'me', syncedAt: null });
    await putOwnership(db, 2, [owned('a1')], 'collection');
    await putOwnership(db, 1, [owned('a2')], 'wishlist');
    await db.itemTags.put({ itemKey: 'a3', tagIds: [1] });
    const stack = { mode: 'common-ground', openedAt: 0, updatedAt: 0 } as const;
    await db.stacks.add({ ...stack, id: 1, kind: 'own', name: 'Mine', items: ['a4'], muted: [] });
    await db.stacks.add({ ...stack, id: 2, kind: 'tag', tagId: 1, muted: ['a5'] });
    await db.heard.put({ matchKey: 'a6', heardAt: 0, source: 'manual' });
    await db.heardTracks.put({ matchKey: 'a7', trackKeys: [], trackCount: null });
    await db.hides.put({ kind: 'release', key: 'a8', hiddenAt: 0 });
    await db.purchases.put({
      saleItemId: 1,
      itemKey: 'a9',
      kind: 'album',
      paid: 1,
      currency: 'EUR',
      paidAt: 0,
      sellerBandId: 1,
      sellerName: 'Artist',
      gift: false,
      preorder: false,
      subscription: false,
      refunded: 0,
      fanId: 1,
      ownersAtPurchase: null,
    });
    await db.wishlistMarks.put({ fanId: 1, itemKey: 'a10', since: 0 });
    await db.listActions.add({ itemKey: 'a12', source: 'stack', action: 'cart', at: 0 });
    await db.releaseSupporters.put({ itemKey: 'a13', fanIds: [], fetchedAt: 0 });

    expect(await forgetOrphanedItems(db)).toBe(orphans.length);
    expect((await db.items.toCollection().primaryKeys()).sort()).toEqual([...kept].sort());
  });

  it('works through more items than one batch', async () => {
    await putItems(
      db,
      Array.from({ length: 6000 }, (_, i) => record(`a${i + 1}`)),
    );
    await putOwnership(db, 2, [owned('a6000')], 'collection');
    expect(await forgetOrphanedItems(db)).toBe(5999);
    expect(await db.items.toCollection().primaryKeys()).toEqual(['a6000']);
  }, 60_000);
});
