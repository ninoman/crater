// Your Purchases page into the DB, for Wrapped's money slide (decisions §44). About one request
// per 10 purchases: the whole history the first time, then only pages with something new.

import { purchasePages } from '../bandcamp';
import { knownSaleItemIds, markPurchasesRead, putPurchases, type MeRecord } from '../db';
import type { SyncMode } from '../shared/sync';
import type { SyncDeps } from './syncMe';

export async function syncPurchases(
  deps: SyncDeps,
  me: MeRecord,
  requested: SyncMode,
): Promise<void> {
  // Stopping at known purchases only holds against a history read to the end once: a read cut
  // short, or one brought in by an import, may lack older ones.
  const mode = me.purchasesRead ? requested : 'full';
  const known = await knownSaleItemIds(deps.db, me.fanId);
  let fetched = 0;
  for await (const page of purchasePages(deps.fetchJson, me.username)) {
    fetched += page.purchases.length;
    deps.onPurchasesProgress(fetched);
    // Newest first, so a page of known purchases means everything older is known too. A full
    // sync reads on, to pick up refunds.
    if (mode === 'incremental' && page.purchases.every((p) => known.has(p.saleItemId))) return;
    await putPurchases(deps.db, me.fanId, page.purchases, deps.now());
    if (page.nextToken) await deps.pause();
  }
  await markPurchasesRead(deps.db);
}
