// Message handlers for your wishlist and collection lists and the tags on their items. The
// rules live in the repos.

import {
  artUrl,
  type FetchJson,
  type FetchText,
  isBandcampUrl,
  type ItemKey,
  editCollectionItem,
  type CollectionOrderEntry,
  type EntryCard,
  fetchCollectors,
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
  getOwnerList,
  getItemTags,
  getMe,
  getPurchaseLists,
  listEntryItems,
  listOwnedItems,
  moveHiddenEntries,
  markUnwishlisted,
  markWishlisted,
  ownedItemKeys,
  putCollectionOrder,
  putOwnerList,
  reorderEntries,
  withNote,
  type CraterDb,
  type OwnedRow,
} from '../db';
import { topCrateMates } from '../scoring/forYou';
import { crateMateOwnerCounts } from '../scoring/wishlistCrateMates';
import type { ListedItem, ListSource } from '../shared/itemList';
import type { MessageHandlers } from '../shared/messages';
import { releaseFromCard } from './releaseFromCard';
import { sellerOf } from './sellerOf';
import { ensureSessionOrigin } from './sessionOrigin';

export type ItemListHandlers = Pick<
  MessageHandlers,
  | 'listItems'
  | 'reorderCollection'
  | 'setCollectionHidden'
  | 'editCollectionNote'
  | 'getCollectors'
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

/** Each release's card parts, by its first entry. */
function entryCards(entries: readonly CollectionOrderEntry[]): Map<ItemKey, EntryCard> {
  const cards = new Map<ItemKey, EntryCard>();
  for (const entry of entries) {
    if (entry.itemKey !== null && entry.card && !cards.has(entry.itemKey)) {
      cards.set(entry.itemKey, entry.card);
    }
  }
  return cards;
}

/** A list's rows and the entries their cards come from (decisions §34). */
async function listRows(
  db: CraterDb,
  fanId: number,
  source: ListSource,
): Promise<{ rows: OwnedRow[]; entries: readonly CollectionOrderEntry[] }> {
  if (source === 'hidden' || source === 'giftsGiven') {
    const entries = await getOwnerList(db, fanId, source);
    return { rows: await listEntryItems(db, entries), entries };
  }
  const rows = await listOwnedItems(db, fanId, source);
  if (source === 'wishlist') return { rows, entries: [] };
  // Hidden releases are still yours, but Bandcamp's collection leaves them out, and so do we.
  const hidden = new Set((await getOwnerList(db, fanId, 'hidden')).map((entry) => entry.itemKey));
  const entries = (await getCollectionOrder(db, fanId)) ?? [];
  return { rows: rows.filter((row) => !hidden.has(row.item.itemKey)), entries };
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
      const { rows, entries } = await listRows(db, me.fanId, source);
      // Crate mates who own it only matters for what you might still buy.
      const owners =
        source === 'wishlist' ? await crateMateOwners(db, rows, await topCrateMatesK()) : [];
      const cards = entryCards(entries);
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
          otherOwners: item.supporterCount == null ? null : Math.max(0, item.supporterCount - 1),
          card: cards.get(item.itemKey) ?? null,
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
    setCollectionHidden: async ({ itemKey, hidden }) => {
      const me = await getMe(db);
      if (!me) return { status: 'signed-out' };
      // The entry id the sync stored; for albums and tracks it's the release's own id anyway.
      const stored = [
        ...((await getCollectionOrder(db, me.fanId)) ?? []),
        ...(await getOwnerList(db, me.fanId, 'hidden')),
      ];
      const itemId =
        stored.find((entry) => entry.itemKey === itemKey)?.itemId ??
        parseItemKey(itemKey).tralbumId;
      await ensureSessionOrigin();
      const result = await hideCollectionItem(
        { fetchText, fetchJson },
        { username: me.username, fanId: me.fanId, itemKey, itemId, hidden },
      );
      if (result.status === 'done') await moveHiddenEntries(db, me.fanId, itemKey, hidden);
      return result;
    },
    editCollectionNote: async ({ itemKey, note }) => {
      const me = await getMe(db);
      if (!me) return { status: 'signed-out' };
      const stored = await getCollectionOrder(db, me.fanId);
      const hidden = await getOwnerList(db, me.fanId, 'hidden');
      const entry = [...(stored ?? []), ...hidden].find(
        (candidate) => candidate.itemKey === itemKey,
      );
      await ensureSessionOrigin();
      const result = await editCollectionItem(
        { fetchText, fetchJson },
        {
          username: me.username,
          fanId: me.fanId,
          itemKey,
          itemId: entry?.itemId ?? parseItemKey(itemKey).tralbumId,
          ...note,
        },
      );
      if (result.status === 'done') {
        if (stored) await putCollectionOrder(db, me.fanId, withNote(stored, itemKey, note));
        await putOwnerList(db, me.fanId, 'hidden', withNote(hidden, itemKey, note));
      }
      return result;
    },
    getCollectors: async ({ itemKey }) => {
      const me = await getMe(db);
      return me ? fetchCollectors(fetchJson, itemKey, me.fanId) : null;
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
