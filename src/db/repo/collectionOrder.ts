// Your collection's order as Bandcamp keeps it (decisions §29), and your hidden and gifts given
// lists beside it (decisions §35).

import type { CollectionOrderEntry, ItemKey, OwnerList } from '../../bandcamp';
import type { CollectionNote } from '../../shared/itemList';
import { withNote } from '../collectionOrder';
import type { CollectionOrderRecord, CraterDb } from '../schema';

/** Null before a sync has read the whole collection once. */
export async function getCollectionOrder(
  db: CraterDb,
  fanId: number,
): Promise<CollectionOrderEntry[] | null> {
  return (await db.collectionOrder.get(fanId))?.entries ?? null;
}

/** Empty before a sync has read it. */
export async function getOwnerList(
  db: CraterDb,
  fanId: number,
  list: OwnerList,
): Promise<CollectionOrderEntry[]> {
  return (await db.collectionOrder.get(fanId))?.[list] ?? [];
}

export async function putCollectionOrder(
  db: CraterDb,
  fanId: number,
  entries: CollectionOrderEntry[],
): Promise<void> {
  await putFields(db, fanId, { entries });
}

export async function putOwnerList(
  db: CraterDb,
  fanId: number,
  list: OwnerList,
  entries: CollectionOrderEntry[],
): Promise<void> {
  await putFields(db, fanId, { [list]: entries });
}

/** Moves a release's entries between the collection and the hidden list, to the top of either. */
export async function moveHiddenEntries(
  db: CraterDb,
  fanId: number,
  itemKey: ItemKey,
  hidden: boolean,
): Promise<void> {
  await db.transaction('rw', db.collectionOrder, async () => {
    const record = await db.collectionOrder.get(fanId);
    if (!record) return;
    const from = (hidden ? record.entries : record.hidden) ?? [];
    const to = (hidden ? record.hidden : record.entries) ?? [];
    const moved = from.filter((entry) => entry.itemKey === itemKey);
    const left = from.filter((entry) => entry.itemKey !== itemKey);
    const [entries, hiddenEntries] = hidden ? [left, [...moved, ...to]] : [[...moved, ...to], left];
    await db.collectionOrder.put({ ...record, entries, hidden: hiddenEntries });
  });
}

/**
 * Saves `note` on the release's card in the collection and hidden lists. Reads them fresh, so a
 * hide or sync that finished while the note was posting is kept.
 */
export async function putNote(
  db: CraterDb,
  fanId: number,
  itemKey: ItemKey,
  note: CollectionNote,
): Promise<void> {
  await db.transaction('rw', db.collectionOrder, async () => {
    const record = await db.collectionOrder.get(fanId);
    if (!record) return;
    await db.collectionOrder.put({
      ...record,
      entries: withNote(record.entries, itemKey, note),
      ...(record.hidden && { hidden: withNote(record.hidden, itemKey, note) }),
    });
  });
}

/** Writes some lists and keeps the others. */
async function putFields(
  db: CraterDb,
  fanId: number,
  fields: Partial<Omit<CollectionOrderRecord, 'fanId'>>,
): Promise<void> {
  await db.transaction('rw', db.collectionOrder, async () => {
    const record = await db.collectionOrder.get(fanId);
    await db.collectionOrder.put({ fanId, entries: [], ...record, ...fields });
  });
}
