// Your wishlist and collection as lists, with your tags on their items (decisions §14, §24).
// Tags live apart from `items` and `ownership`, keyed by item, so a scan rewriting `items` or a
// sync rewriting `ownership` keeps them.

import type { CollectionOrderEntry, ItemKey } from '../../bandcamp';
import type { ItemTags } from '../../shared/itemList';
import type { CraterDb, ItemRecord, ItemTagsRecord, OwnershipRecord } from '../schema';
import { orderRanks } from '../collectionOrder';
import { getCollectionOrder, getOwnerList } from './collectionOrder';
import { fanRows, fanRowsFor, ownershipTables } from './ownershipStore';
import { getItemList } from './items';

type Source = OwnershipRecord['source'];

/** An item in one of your lists with what we know of the release and what you added to it. */
export interface OwnedRow {
  item: ItemRecord;
  /** albumKey ?? itemKey, what crate mates' collections are matched on. */
  matchKey: ItemKey;
  /** When you wishlisted or bought it; null when Bandcamp didn't say. */
  addedAt: number | null;
  tagIds: number[];
}

/**
 * Your wishlist newest first, or your collection in the order you gave it on Bandcamp, with any
 * item the order doesn't know yet first (decisions §29). Items whose metadata we lack are left out.
 */
export async function listOwnedItems(
  db: CraterDb,
  fanId: number,
  source: Source,
): Promise<OwnedRow[]> {
  return db.transaction(
    'r',
    [...ownershipTables(db), db.items, db.bands, db.itemTags, db.collectionOrder],
    async () => {
      const order = source === 'collection' ? await getCollectionOrder(db, fanId) : null;
      const owned = (await fanRows(db, fanId)).filter((row) => row.source === source);
      const keys = owned.map((row) => row.itemKey);
      const [items, tags] = await Promise.all([getItemList(db, keys), db.itemTags.bulkGet(keys)]);
      const rows = owned.flatMap((row, i): OwnedRow[] => {
        const item = items[i];
        if (!item) return [];
        return [
          { item, matchKey: row.matchKey, addedAt: row.addedAt, tagIds: tags[i]?.tagIds ?? [] },
        ];
      });
      const newest = rows.sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
      return order ? inOrder(newest, orderRanks(order)) : newest;
    },
  );
}

/**
 * Your hidden items or gifts given, in Bandcamp's order, one row per release (decisions §35).
 * Items whose metadata we lack are left out.
 */
export async function listEntryItems(
  db: CraterDb,
  entries: readonly CollectionOrderEntry[],
): Promise<OwnedRow[]> {
  const seen = new Set<ItemKey>();
  const firsts: { itemKey: ItemKey; addedAt: number | null }[] = [];
  for (const { itemKey, addedAt } of entries) {
    if (itemKey === null || seen.has(itemKey)) continue;
    seen.add(itemKey);
    firsts.push({ itemKey, addedAt: addedAt ?? null });
  }
  const keys = firsts.map((entry) => entry.itemKey);
  return db.transaction('r', [db.items, db.bands, db.itemTags], async () => {
    const [items, tags] = await Promise.all([getItemList(db, keys), db.itemTags.bulkGet(keys)]);
    return firsts.flatMap((entry, i): OwnedRow[] => {
      const item = items[i];
      if (!item) return [];
      const matchKey = item.albumKey ?? item.itemKey;
      return [{ item, matchKey, addedAt: entry.addedAt, tagIds: tags[i]?.tagIds ?? [] }];
    });
  });
}

/** Ranked rows by rank, after the unranked ones, which keep their order. Stable. */
function inOrder(rows: OwnedRow[], ranks: Map<ItemKey, number>): OwnedRow[] {
  const rank = (row: OwnedRow) => ranks.get(row.item.itemKey) ?? -1;
  return rows.sort((a, b) => rank(a) - rank(b));
}

/** Your tags on an item you own or wishlisted, or null when it's in neither list. */
export async function getItemTags(
  db: CraterDb,
  fanId: number,
  itemKey: ItemKey,
): Promise<ItemTags | null> {
  return db.transaction('r', [...ownershipTables(db), db.itemTags], async () => {
    const [row] = await fanRowsFor(db, fanId, [itemKey]);
    if (!row) return null;
    return { source: row.source, tagIds: (await db.itemTags.get(itemKey))?.tagIds ?? [] };
  });
}

/** Adds a tag to, or removes it from, many items in one transaction. Returns how many changed. */
export async function assignItemTag(
  db: CraterDb,
  tagId: number,
  itemKeys: ItemKey[],
  action: 'add' | 'remove',
): Promise<number> {
  return db.transaction('rw', [db.tags, db.itemTags], async () => {
    if (action === 'add' && !(await db.tags.get(tagId))) return 0;
    const rows = await db.itemTags.bulkGet(itemKeys);
    const changed = itemKeys.flatMap((itemKey, i): ItemTagsRecord[] => {
      const tagIds = rows[i]?.tagIds ?? [];
      if (tagIds.includes(tagId) === (action === 'add')) return [];
      return [
        {
          itemKey,
          tagIds: action === 'add' ? [...tagIds, tagId] : tagIds.filter((id) => id !== tagId),
        },
      ];
    });
    await db.itemTags.bulkPut(changed);
    return changed.length;
  });
}

/**
 * After a full sync: drops tags of items that are in neither list any more. A bought item keeps
 * its tags (decisions §24).
 */
export async function pruneItemData(db: CraterDb, fanId: number): Promise<void> {
  await db.transaction(
    'rw',
    [...ownershipTables(db), db.itemTags, db.collectionOrder],
    async () => {
      // Gifts you gave aren't yours, but their tags stay while they're in your gifts list (§35).
      // Hidden releases keep theirs too, even when the hidden list failed to sync this time.
      const ownerLists = [
        ...(await getOwnerList(db, fanId, 'giftsGiven')),
        ...(await getOwnerList(db, fanId, 'hidden')),
      ];
      const listed = new Set([
        ...(await fanRows(db, fanId)).map((row) => row.itemKey),
        ...ownerLists.flatMap((entry) => (entry.itemKey === null ? [] : [entry.itemKey])),
      ]);
      await db.itemTags.filter((row) => !listed.has(row.itemKey)).delete();
    },
  );
}

/** Which of `itemKeys` are in your wishlist or collection. */
export async function listedKeys(
  db: CraterDb,
  fanId: number,
  itemKeys: ItemKey[],
): Promise<Set<ItemKey>> {
  const rows = await fanRowsFor(db, fanId, itemKeys);
  return new Set(rows.flatMap((row) => (row ? [row.itemKey] : [])));
}
