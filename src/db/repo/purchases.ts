// Your own purchases, from the Purchases page (decisions §44).

import type { ItemKey, Purchase } from '../../bandcamp';
import type { CraterDb, PurchaseRecord } from '../schema';
import { getItemFields } from './items';

/** A purchase first seen later than this after paying gets no owner count: it'd be today's. */
const OWNERS_AT_PURCHASE_WITHIN_MS = 7 * 24 * 60 * 60 * 1000;

/** The sale ids of your purchases already stored. */
export async function knownSaleItemIds(db: CraterDb, fanId: number): Promise<Set<number>> {
  return new Set(await db.purchases.where('fanId').equals(fanId).primaryKeys());
}

/**
 * Saves purchases as read now. A row seen before keeps its owner count; a new one takes the
 * release's current count when it was bought within the last week.
 */
export async function putPurchases(
  db: CraterDb,
  fanId: number,
  purchases: readonly Purchase[],
  now: number,
): Promise<void> {
  await db.transaction('rw', [db.purchases, db.items], async () => {
    const old = await db.purchases.bulkGet(purchases.map((p) => p.saleItemId));
    const keys = purchases.map((p) => p.itemKey).filter((key): key is ItemKey => key !== null);
    const fields = await getItemFields(db, keys);
    const owners = new Map(keys.map((key, i) => [key, fields[i]?.supporterCount ?? null]));
    const rows = purchases.map((purchase, i): PurchaseRecord => {
      const kept = old[i]?.ownersAtPurchase;
      const fresh = now - purchase.paidAt <= OWNERS_AT_PURCHASE_WITHIN_MS && purchase.itemKey;
      return {
        ...purchase,
        fanId,
        ownersAtPurchase:
          kept ?? (fresh ? (owners.get(purchase.itemKey as ItemKey) ?? null) : null),
      };
    });
    await db.purchases.bulkPut(rows);
  });
}

/** Your purchases, in no particular order. */
export function purchasesOf(db: CraterDb, fanId: number): Promise<PurchaseRecord[]> {
  return db.purchases.where('fanId').equals(fanId).toArray();
}

export function countPurchases(db: CraterDb, fanId: number): Promise<number> {
  return db.purchases.where('fanId').equals(fanId).count();
}
