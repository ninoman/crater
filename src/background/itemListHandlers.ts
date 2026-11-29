// Message handlers for your wishlist and collection lists and the tags on their items. The
// rules live in the repos.

import {
  artUrl,
  type FetchJson,
  type FetchText,
  isBandcampUrl,
  hideCollectionItem,
  keyToNumber,
  parseItemKey,
  saveCollectionOrder,
  setWishlisted,
  setWishlistedFromFanPage,
} from '../bandcamp';
import {
  assignItemTag,
  getCollectionOrder,
  getCrateMates,
  getItemTags,
  getMe,
  getPurchaseLists,
  listOwnedItems,
  markHiddenFromCollection,
  markUnwishlisted,
  markWishlisted,
  ownedItemKeys,
  putCollectionOrder,
  reorderEntries,
  type CraterDb,
  type OwnedRow,
} from '../db';
import { topCrateMates } from '../scoring/forYou';
import { crateMateOwnerCounts } from '../scoring/wishlistCrateMates';
import type { ListedItem } from '../shared/itemList';
import type { MessageHandlers } from '../shared/messages';
import { releaseFromCard } from './releaseFromCard';
import { sellerOf } from './sellerOf';
import { ensureSessionOrigin } from './sessionOrigin';

export type ItemListHandlers = Pick<
  MessageHandlers,
  | 'listItems'
  | 'reorderCollection'
  | 'hideFromCollection'
  | 'getItemTags'
  | 'assignItemTag'
  | 'markWishlisted'
  | 'markCardWishlisted'
  | 'markUnwishlisted'
  | 'setWishlisted'
>;

/** How many of your top crate mates own each row's release, in row order. */
async function crateMateOwners(db: CraterDb, rows: readonly OwnedRow[], k: number) {
  const top = topCrateMates(await getCrateMates(db), k);
  const lists = await getPurchaseLists(
    db,
    top.map((crateMate) => crateMate.fanId),
  );
  return crateMateOwnerCounts(
    rows.map((row) => keyToNumber(row.matchKey)),
    lists.map((list) => list.matchIds),
  );
}

export function itemListHandlers(
  db: CraterDb,
  topCrateMatesK: () => Promise<number>,
  fetchJson: FetchJson,
  fetchText: FetchText,
): ItemListHandlers {
  return {
    // Before your first sync there's no `me`, so no lists yet.
    listItems: async ({ source }) => {
      const me = await getMe(db);
      if (!me) return [];
      const rows = await listOwnedItems(db, me.fanId, source);
      // Crate mates who own it only matters for what you might still buy.
      const owners =
        source === 'wishlist' ? await crateMateOwners(db, rows, await topCrateMatesK()) : [];
      return rows.map(({ item, addedAt, tagIds }, i): ListedItem => {
        return {
          itemKey: item.itemKey,
          title: item.title,
          artist: item.artist,
          label: item.label,
          url: item.url,
          coverUrl: item.artId === null ? null : artUrl(item.artId),
          addedAt,
          tagIds,
          crateMateOwners: owners[i] ?? 0,
        };
      });
    },
    reorderCollection: async ({ itemKeys }) => {
      const me = await getMe(db);
      if (!me) return { status: 'signed-out' };
      const stored = await getCollectionOrder(db, me.fanId);
      if (!stored) return { status: 'not-synced' };
      // Releases gone from your collection since the last full sync aren't sent back.
      const owned = await ownedItemKeys(db, me.fanId, 'collection');
      const entries = reorderEntries(
        stored.filter((entry) => entry.itemKey === null || owned.has(entry.itemKey)),
        itemKeys,
      );
      await ensureSessionOrigin();
      const result = await saveCollectionOrder(
        { fetchText, fetchJson },
        { username: me.username, fanId: me.fanId, itemIds: entries.map((entry) => entry.itemId) },
      );
      if (result.status === 'done') await putCollectionOrder(db, me.fanId, entries);
      return result;
    },
    hideFromCollection: async ({ itemKey }) => {
      const me = await getMe(db);
      if (!me) return { status: 'signed-out' };
      // The entry id the sync stored; for albums and tracks it's the release's own id anyway.
      const stored = await getCollectionOrder(db, me.fanId);
      const itemId =
        stored?.find((entry) => entry.itemKey === itemKey)?.itemId ??
        parseItemKey(itemKey).tralbumId;
      await ensureSessionOrigin();
      const result = await hideCollectionItem(
        { fetchText, fetchJson },
        { username: me.username, fanId: me.fanId, itemKey, itemId },
      );
      if (result.status === 'done') await markHiddenFromCollection(db, me.fanId, itemKey);
      return result;
    },
    getItemTags: async ({ itemKey }) => {
      const me = await getMe(db);
      return me ? getItemTags(db, me.fanId, itemKey) : null;
    },
    assignItemTag: ({ tagId, itemKeys, action }) => assignItemTag(db, tagId, itemKeys, action),
    markWishlisted: async ({ release }) => {
      const me = await getMe(db);
      if (!me) return false;
      await markWishlisted(db, me.fanId, release, Date.now());
      return true;
    },
    markCardWishlisted: async ({ card }) => {
      const me = await getMe(db);
      if (!me) return false;
      await markWishlisted(db, me.fanId, await releaseFromCard(db, fetchJson, card), Date.now());
      return true;
    },
    markUnwishlisted: async ({ itemKey }) => {
      const me = await getMe(db);
      if (me) await markUnwishlisted(db, me.fanId, itemKey);
      return null;
    },
    setWishlisted: async ({ url, release, wishlisted }) => {
      const me = await getMe(db);
      if (!me) return { status: 'signed-out' };
      const fetchers = { fetchText, fetchJson };
      const wanted = { fanId: me.fanId, itemKey: release.itemKey, wishlisted };
      let change: { status: 'done' | 'signed-out' };
      if (isBandcampUrl(url)) {
        await ensureSessionOrigin();
        change = await setWishlisted(fetchers, url, wanted);
      } else {
        // A custom domain's page can't be fetched (§5): the crumb comes from your fan page.
        const keys = release.albumKey ? [release.itemKey, release.albumKey] : [release.itemKey];
        const bandId = await sellerOf(db, url, keys);
        if (bandId === null) return { status: 'unavailable' };
        await ensureSessionOrigin();
        change = await setWishlistedFromFanPage(fetchers, {
          ...wanted,
          username: me.username,
          bandId,
        });
      }
      if (change.status === 'signed-out') return change;
      if (wishlisted) await markWishlisted(db, me.fanId, release, Date.now());
      else await markUnwishlisted(db, me.fanId, release.itemKey);
      return change;
    },
  };
}
