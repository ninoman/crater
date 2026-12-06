import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CollectionItem, ItemKey } from '../../bandcamp';
import { CraterDb } from '../schema';
import { upsertCollectionItems } from './items';
import { markUnwishlisted, markWishlisted, putOwnership } from './ownership';
import { createTag, deleteTag, exportTags, importTags } from './tags';
import { putCollectionOrder } from './collectionOrder';
import { assignItemTag, getItemTags, listedKeys, listOwnedItems, pruneItemData } from './itemLists';
import { deleteOwnershipRow, ownershipRow } from '../../../tests/ownership';

const ME = 7;

function item(itemKey: ItemKey, addedAt: number | null): CollectionItem {
  return {
    itemKey,
    albumKey: null,
    title: `Title ${itemKey}`,
    artist: `Artist ${itemKey}`,
    bandId: 1,
    url: `https://artist.bandcamp.com/album/${itemKey}`,
    artId: 7,
    purchaseKind: 'album',
    label: null,
    labelId: null,
    genreId: null,
    otherOwners: null,
    addedAt,
    compilation: false,
  };
}

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  const wished = [item('a1', 100), item('a2', 300), item('t3', null)];
  const owned = [item('a4', 200)];
  await upsertCollectionItems(db, [...wished, ...owned]);
  await putOwnership(db, ME, wished, 'wishlist');
  await putOwnership(db, ME, owned, 'collection');
});

afterEach(async () => {
  await db.delete();
});

async function tagId(name: string): Promise<number> {
  const result = await createTag(db, name);
  if (!result.ok) throw new Error(result.reason);
  return result.tag.id;
}

describe('listOwnedItems', () => {
  it('lists the collection in Bandcamp’s order, with releases it doesn’t know yet first', async () => {
    const owned = [item('a5', 500), item('a6', 600), item('a8', 800)];
    await upsertCollectionItems(db, owned);
    await putOwnership(db, ME, owned, 'collection');
    await putCollectionOrder(db, ME, [
      { itemId: 6, itemKey: 'a6' },
      { itemId: 99, itemKey: null },
      { itemId: 4, itemKey: 'a4' },
      { itemId: 5, itemKey: 'a5' },
    ]);

    const rows = await listOwnedItems(db, ME, 'collection');

    expect(rows.map((row) => row.item.itemKey)).toEqual(['a8', 'a6', 'a4', 'a5']);
  });

  it('lists only wishlisted items, newest first, with their tags', async () => {
    const dub = await tagId('dub');
    await assignItemTag(db, dub, ['a1'], 'add');

    const rows = await listOwnedItems(db, ME, 'wishlist');

    expect(rows.map((row) => row.item.itemKey)).toEqual(['a2', 'a1', 't3']);
    expect(rows.map((row) => row.tagIds)).toEqual([[], [dub], []]);
    expect(rows[0]?.addedAt).toBe(300);
  });

  it('lists the collection on its own, with purchase dates', async () => {
    const rows = await listOwnedItems(db, ME, 'collection');

    expect(rows.map((row) => row.item.itemKey)).toEqual(['a4']);
    expect(rows[0]?.addedAt).toBe(200);
  });

  it('is empty for someone else', async () => {
    expect(await listOwnedItems(db, 99, 'wishlist')).toEqual([]);
  });
});

describe('markWishlisted / markUnwishlisted', () => {
  it('puts an item hearted on its page in the wishlist', async () => {
    await upsertCollectionItems(db, [item('a5', null)]);

    await markWishlisted(db, ME, { itemKey: 'a5', albumKey: null }, 500);

    expect((await listOwnedItems(db, ME, 'wishlist'))[0]).toMatchObject({
      item: { itemKey: 'a5' },
      addedAt: 500,
    });
    expect((await getItemTags(db, ME, 'a5'))?.tagIds).toEqual([]);
  });

  it('leaves an owned item owned and a wishlisted one its date', async () => {
    await markWishlisted(db, ME, { itemKey: 'a4', albumKey: null }, 500);
    await markWishlisted(db, ME, { itemKey: 'a1', albumKey: null }, 500);

    expect((await getItemTags(db, ME, 'a4'))?.source).toBe('collection');
    expect(
      (await listOwnedItems(db, ME, 'wishlist')).find((row) => row.item.itemKey === 'a1')?.addedAt,
    ).toBe(100);
  });

  it('keeps the tags of a removed item for a quick re-add', async () => {
    const dub = await tagId('dub');
    await assignItemTag(db, dub, ['a1'], 'add');

    await markUnwishlisted(db, ME, 'a1');
    expect(await getItemTags(db, ME, 'a1')).toBeNull();

    await markWishlisted(db, ME, { itemKey: 'a1', albumKey: null }, 500);
    expect((await getItemTags(db, ME, 'a1'))?.tagIds).toEqual([dub]);
  });

  it('never removes an owned item', async () => {
    await markUnwishlisted(db, ME, 'a4');

    expect(await ownershipRow(db, ME, 'a4')).toBeDefined();
  });
});

describe('getItemTags', () => {
  it('answers tags and the list for an item you own or wishlisted, and null for anything else', async () => {
    const dub = await tagId('dub');
    await assignItemTag(db, dub, ['a1', 'a4'], 'add');

    expect(await getItemTags(db, ME, 'a1')).toEqual({ source: 'wishlist', tagIds: [dub] });
    expect(await getItemTags(db, ME, 'a2')).toEqual({ source: 'wishlist', tagIds: [] });
    expect(await getItemTags(db, ME, 'a4')).toEqual({ source: 'collection', tagIds: [dub] });
    expect(await getItemTags(db, ME, 'a99')).toBeNull();
  });
});

describe('assignItemTag', () => {
  it('adds and removes a tag on many items in one call, counting the changes', async () => {
    const dub = await tagId('dub');

    expect(await assignItemTag(db, dub, ['a1', 'a2'], 'add')).toBe(2);
    expect(await assignItemTag(db, dub, ['a1', 'a2'], 'add')).toBe(0);
    expect(await assignItemTag(db, dub, ['a1', 't3'], 'remove')).toBe(1);
    expect((await getItemTags(db, ME, 'a1'))?.tagIds).toEqual([]);
    expect((await getItemTags(db, ME, 'a2'))?.tagIds).toEqual([dub]);
  });

  it('adds nothing for a tag that does not exist', async () => {
    expect(await assignItemTag(db, 999, ['a1'], 'add')).toBe(0);
  });
});

describe('item tags and the rest', () => {
  it('survive the item being saved again by a sync', async () => {
    const dub = await tagId('dub');
    await assignItemTag(db, dub, ['a1'], 'add');
    await upsertCollectionItems(db, [item('a1', 100)]);
    await putOwnership(db, ME, [item('a1', 100)], 'wishlist');

    expect((await getItemTags(db, ME, 'a1'))?.tagIds).toEqual([dub]);
  });

  it('are taken off by deleting the tag', async () => {
    const dub = await tagId('dub');
    const techno = await tagId('techno');
    await assignItemTag(db, dub, ['a1', 'a2'], 'add');
    await assignItemTag(db, techno, ['a1'], 'add');

    await deleteTag(db, dub);

    expect((await getItemTags(db, ME, 'a1'))?.tagIds).toEqual([techno]);
    expect((await getItemTags(db, ME, 'a2'))?.tagIds).toEqual([]);
  });

  it('finds which keys are in either list', async () => {
    expect(await listedKeys(db, ME, ['a1', 'a4', 'a99'])).toEqual(new Set(['a1', 'a4']));
  });
});

describe('pruneItemData', () => {
  it('drops tags of items in neither list', async () => {
    const dub = await tagId('dub');
    await assignItemTag(db, dub, ['a1', 'a2', 'a4', 'a99'], 'add');
    await deleteOwnershipRow(db, ME, 'a2');

    await pruneItemData(db, ME);

    expect((await db.itemTags.toCollection().primaryKeys()).sort()).toEqual(['a1', 'a4']);
  });
});

describe('tag backup with items', () => {
  it('exports item assignments and imports them back, skipping items in neither list', async () => {
    const dub = await tagId('dub');
    await assignItemTag(db, dub, ['a1', 'a2'], 'add');
    const backup = await exportTags(db);
    expect(backup.tags).toEqual([{ name: 'dub', assignments: [], items: ['a1', 'a2'] }]);

    await deleteTag(db, dub);
    const entry = { name: 'Dub', assignments: [], items: ['a1', 'a4', 'a99'] as ItemKey[] };
    const summary = await importTags(db, { version: 2, tags: [entry] }, ME);

    expect(summary).toEqual({ tagsCreated: 1, assigned: 2, skipped: 1 });
    const [tag] = await db.tags.toArray();
    expect((await getItemTags(db, ME, 'a1'))?.tagIds).toEqual([tag?.id]);
  });

  it('skips every item when nobody is logged in', async () => {
    const entry = { name: 'dub', assignments: [], items: ['a1'] as ItemKey[] };
    expect(await importTags(db, { version: 2, tags: [entry] }, null)).toEqual({
      tagsCreated: 1,
      assigned: 0,
      skipped: 1,
    });
  });
});
