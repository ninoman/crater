// Pulls the logged-in fan's own collection and wishlist into the DB. No cap for yourself.

import {
  BandcampApiError,
  collectionPages,
  type CollectionList,
  type CollectionOrderEntry,
  type FetchJson,
  type ItemKey,
  type OwnerList,
} from '../bandcamp';
import {
  getCollectionOrder,
  markSynced,
  mergeTopOfOrder,
  putCollectionOrder,
  putOwnerList,
  ownedItemKeys,
  keepWishlistMarks,
  wishlistedSince,
  pruneItemData,
  putOwnership,
  removeOwnershipExcept,
  upsertCollectionItems,
  type CraterDb,
  type MeRecord,
} from '../db';
import type { SyncMode, SyncStep } from '../shared/sync';
import { logStepError } from './errorLog';
import { syncFollowing } from './syncFollowing';
import { syncPurchases } from './syncPurchases';

export interface SyncDeps {
  db: CraterDb;
  fetchJson: FetchJson;
  batchSize: number;
  /** Waits between page requests, to stay polite. */
  pause: () => Promise<void>;
  now: () => number;
  onProgress: (itemsFetched: number) => void;
  onFollowingProgress: (followingFetched: number) => void;
  onPurchasesProgress: (purchasesFetched: number) => void;
  onStep: (step: SyncStep) => void;
  /** True while the Wrapped page waits for your purchases: they go next (decisions §52). */
  purchasesFirst: () => boolean;
}

/**
 * Syncs your wishlist, then your followings, then your collection. The two short lists go
 * first, so their tabs fill in within seconds of a first sync instead of after a big
 * collection (decisions §14). The wishlist goes before the collection so that, if an item was
 * bought since, the collection pass overwrites its row. Returns the collection items that
 * weren't in your collection before.
 */
export async function syncMe(deps: SyncDeps, me: MeRecord, mode: SyncMode): Promise<ItemKey[]> {
  const before = await ownedItemKeys(deps.db, me.fanId, 'collection');
  // Last by default, so a new purchase finds its release's owner count. Its own failure leaves the
  // purchases as they were.
  let purchasesRead = false;
  const purchases = async () => {
    if (purchasesRead) return;
    purchasesRead = true;
    deps.onStep('purchases');
    await syncPurchases(deps, me, mode).catch((error: unknown) => {
      console.error('crater: purchases sync failed', error);
      return logStepError('sync-purchases', error);
    });
  };
  const purchasesIfWaitedFor = () => (deps.purchasesFirst() ? purchases() : undefined);

  await purchasesIfWaitedFor();
  deps.onStep('wishlist');
  const { fetched } = await syncList(deps, me.fanId, 'wishlist', mode, 0);
  await purchasesIfWaitedFor();
  deps.onStep('following');
  // Its own failure leaves the followings as they were and doesn't stop the collection sync.
  await syncFollowing(deps, me.fanId).catch((error: unknown) => {
    console.error('crater: following sync failed', error);
    return logStepError('sync-following', error);
  });
  await purchasesIfWaitedFor();
  deps.onStep('collection');
  await syncCollection(deps, me.fanId, mode, fetched);
  // After the collection: a full sync drops what it didn't see, hidden releases included.
  for (const list of ['hidden', 'giftsGiven'] as const) {
    await syncOwnerList(deps, me.fanId, list).catch((error: unknown) => {
      console.error(`crater: ${list} sync failed`, error);
      return logStepError(`sync-${list}`, error);
    });
  }
  await purchases();
  // After both lists: a wishlisted item bought since is in the collection now and keeps its tags.
  if (mode === 'full') await pruneItemData(deps.db, me.fanId);
  await markSynced(deps.db, deps.now(), mode === 'full');
  const after = await ownedItemKeys(deps.db, me.fanId, 'collection');
  return [...after].filter((key) => !before.has(key));
}

/**
 * The collection, and its order (decisions §29). Without a stored order the collection syncs in
 * full, so the order is whole; an incremental sync updates only the top of it.
 */
async function syncCollection(
  deps: SyncDeps,
  fanId: number,
  requested: SyncMode,
  fetchedSoFar: number,
): Promise<void> {
  const stored = await getCollectionOrder(deps.db, fanId);
  // An order stored before cards were (decisions §34) needs one full read to fill them in.
  const lacksCards = stored?.some((entry) => entry.itemKey !== null && !entry.card) ?? true;
  const mode = lacksCards ? 'full' : requested;
  const { order } = await syncList(deps, fanId, 'collection', mode, fetchedSoFar);
  const entries = mode === 'full' || stored === null ? order : mergeTopOfOrder(stored, order);
  await putCollectionOrder(deps.db, fanId, entries);
}

/**
 * Your hidden items or gifts given, read whole each sync: they're short (decisions §35). Hidden
 * releases you bought stay yours, so they keep counting for recommendations and crate mates;
 * gifts you gave, hidden or not, never do.
 */
async function syncOwnerList(deps: SyncDeps, fanId: number, list: OwnerList): Promise<void> {
  const order: CollectionOrderEntry[] = [];
  for await (const page of collectionPages(deps.fetchJson, list, fanId, deps.batchSize)) {
    order.push(...page.order);
    await upsertCollectionItems(deps.db, page.items);
    if (list === 'hidden') {
      const gifts = new Set(order.flatMap((entry) => (entry.card?.gift ? [entry.itemKey] : [])));
      const bought = page.items.filter((item) => !gifts.has(item.itemKey));
      await putOwnership(deps.db, fanId, bought, 'collection');
    }
    if (page.moreAvailable) await deps.pause();
  }
  await putOwnerList(deps.db, fanId, list, order);
}

interface ListSync {
  fetched: number;
  /** The entries read, in Bandcamp's order: the whole list in a full sync, its top otherwise. */
  order: CollectionOrderEntry[];
}

async function syncList(
  deps: SyncDeps,
  fanId: number,
  list: CollectionList,
  mode: SyncMode,
  fetchedSoFar: number,
): Promise<ListSync> {
  const { db } = deps;
  const known = await ownedItemKeys(db, fanId, list);
  const seen = new Set<ItemKey>();
  const order: CollectionOrderEntry[] = [];
  let fetched = fetchedSoFar;
  let first = true;

  try {
    for await (const page of collectionPages(deps.fetchJson, list, fanId, deps.batchSize)) {
      // Kept even from the page that ends an incremental sync, so a release moved into it counts.
      order.push(...page.order);
      const keys = page.items.map((item) => item.itemKey);
      if (mode === 'incremental' && keys.length > 0 && keys.every((key) => known.has(key))) {
        return { fetched, order };
      }
      await upsertCollectionItems(db, page.items);
      // Before the rows turn from wishlist to collection: how long it was wished for (§44).
      if (list === 'collection') {
        await keepWishlistMarks(db, fanId, await wishlistedSince(db, fanId, keys));
      }
      await putOwnership(db, fanId, page.items, list);
      for (const key of keys) seen.add(key);
      fetched += page.items.length;
      deps.onProgress(fetched);
      first = false;
      if (page.moreAvailable) await deps.pause();
    }
  } catch (error) {
    // A hidden wishlist answers {"error": true} on the first page (decisions §1). Keep what we have.
    if (list === 'wishlist' && first && error instanceof BandcampApiError) {
      return { fetched, order };
    }
    throw error;
  }

  if (mode === 'full') {
    await removeOwnershipExcept(db, fanId, list, seen);
  }
  return { fetched, order };
}
