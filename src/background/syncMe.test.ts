import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BandcampRequest } from '../bandcamp';
import {
  assignItemTag,
  countOwnership,
  createTag,
  CraterDb,
  getCollectionOrder,
  getItemTags,
  getOwnerList,
  getMe,
  ownedItemKeys,
  saveViewer,
  type MeRecord,
  wishlistMarksOf,
} from '../db';
import { syncMe, type SyncDeps } from './syncMe';

const FAN = 77;

function rawAlbum(id: number, position: number) {
  return {
    token: `at:${position}`,
    item_type: 'album',
    tralbum_id: id,
    tralbum_type: 'a',
    album_id: null,
    item_title: `Album ${id}`,
    band_id: 1,
    band_name: 'Artist',
    also_collected_count: 3,
    item_art_id: null,
    item_url: `https://artist.bandcamp.com/album/${id}`,
    purchased: '19 Oct 2026 17:18:45 GMT',
  };
}

const LISTS = {
  collection_items: 'collection',
  wishlist_items: 'wishlist',
  hidden_items: 'hidden',
  gifts_given_items: 'giftsGiven',
} as const;

/**
 * Serves collection, wishlist, hidden and gifts pages from in-memory lists, newest first. Gifts
 * carry a gift id, as Bandcamp's do.
 */
function fakeBandcamp(lists: {
  collection: number[];
  wishlist: number[] | 'hidden';
  hidden?: number[];
  giftsGiven?: number[];
}) {
  const requests: string[] = [];
  const fetchJson = async ({ url, init }: BandcampRequest) => {
    if (url.includes('following_'))
      return { followeers: [], more_available: false, last_token: null };
    const list = LISTS[url.split('/').at(-1) as keyof typeof LISTS];
    const body = JSON.parse(init.body as string) as { older_than_token: string; count: number };
    const token = body.older_than_token.startsWith('at:') ? body.older_than_token : 'start';
    requests.push(`${list}:${token}`);
    const ids = lists[list] ?? [];
    if (ids === 'hidden') return { error: true };
    const offset = token === 'start' ? 0 : Number(token.slice(3));
    const page = ids.slice(offset, offset + body.count);
    const end = offset + page.length;
    return {
      items: page.map((id, i) => ({
        ...rawAlbum(id, offset + i + 1),
        gift_id: list === 'giftsGiven' ? id * 10 : null,
      })),
      more_available: end < ids.length,
      // Like Bandcamp, last_token lags behind the end of a page (it points at item 20).
      last_token: page.length ? `at:${offset + 1}` : null,
    };
  };
  return { fetchJson, requests };
}

let db: CraterDb;
let me: MeRecord;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  me = await saveViewer(db, { fanId: FAN, username: 'me' });
});

afterEach(async () => {
  await db.delete();
});

function deps(fetchJson: SyncDeps['fetchJson'], overrides: Partial<SyncDeps> = {}): SyncDeps {
  return {
    db,
    fetchJson,
    batchSize: 2,
    pause: async () => {},
    now: () => 1000,
    onProgress: () => {},
    onFollowingProgress: () => {},
    onPurchasesProgress: () => {},
    onStep: () => {},
    purchasesFirst: () => false,
    ...overrides,
  };
}

describe('syncMe', () => {
  it('pulls the full collection and wishlist and marks the sync time', async () => {
    const bandcamp = fakeBandcamp({ collection: [1, 2, 3, 4, 5], wishlist: [10, 11] });
    let pauses = 0;
    const progress: number[] = [];

    await syncMe(
      deps(bandcamp.fetchJson, {
        pause: async () => void pauses++,
        onProgress: (n) => progress.push(n),
      }),
      me,
      'full',
    );

    expect(await countOwnership(db, FAN, 'collection')).toBe(5);
    expect(await countOwnership(db, FAN, 'wishlist')).toBe(2);
    expect((await db.items.get('a3'))?.supporterCount).toBe(4);
    expect((await getMe(db))?.syncedAt).toBe(1000);
    expect(pauses).toBe(2); // between the three collection pages
    expect(progress).toEqual([2, 4, 6, 7]);
  });

  it('stops an incremental sync at the first page of known items', async () => {
    await syncMe(
      deps(fakeBandcamp({ collection: [1, 2, 3, 4, 5, 6], wishlist: [] }).fetchJson),
      me,
      'full',
    );
    const bandcamp = fakeBandcamp({ collection: [9, 1, 2, 3, 4, 5, 6], wishlist: [] });

    const added = await syncMe(deps(bandcamp.fetchJson), me, 'incremental');

    expect(added).toEqual(['a9']);
    expect(await ownedItemKeys(db, FAN, 'collection')).toContain('a9');
    expect(bandcamp.requests).toEqual([
      'wishlist:start',
      'collection:start',
      'collection:at:2',
      'hidden:start',
      'giftsGiven:start',
    ]);
  });

  it('stores the collection in Bandcamp’s order on a full sync', async () => {
    await syncMe(
      deps(fakeBandcamp({ collection: [3, 1, 2], wishlist: [10] }).fetchJson),
      me,
      'full',
    );

    const order = await getCollectionOrder(db, FAN);
    expect(order?.map((entry) => entry.itemKey)).toEqual(['a3', 'a1', 'a2']);
    expect(order?.map((entry) => entry.itemId)).toEqual([3, 1, 2]);
  });

  it('updates the top of the order on an incremental sync, moves included', async () => {
    await syncMe(
      deps(fakeBandcamp({ collection: [1, 2, 3, 4, 5, 6], wishlist: [] }).fetchJson),
      me,
      'full',
    );
    // A purchase on top, and 2 moved above 1 on Bandcamp.
    const bandcamp = fakeBandcamp({ collection: [9, 2, 1, 3, 4, 5, 6], wishlist: [] });

    await syncMe(deps(bandcamp.fetchJson), me, 'incremental');

    const order = await getCollectionOrder(db, FAN);
    expect(order?.map((entry) => entry.itemKey)).toEqual([
      'a9',
      'a2',
      'a1',
      'a3',
      'a4',
      'a5',
      'a6',
    ]);
    expect(bandcamp.requests).toEqual([
      'wishlist:start',
      'collection:start',
      'collection:at:2',
      'hidden:start',
      'giftsGiven:start',
    ]);
  });

  it('syncs the collection in full when its order isn’t stored yet', async () => {
    await syncMe(
      deps(fakeBandcamp({ collection: [1, 2, 3, 4], wishlist: [] }).fetchJson),
      me,
      'full',
    );
    await db.collectionOrder.clear();
    const bandcamp = fakeBandcamp({ collection: [1, 2, 3, 4], wishlist: [] });

    await syncMe(deps(bandcamp.fetchJson), me, 'incremental');

    expect(bandcamp.requests).toEqual([
      'wishlist:start',
      'collection:start',
      'collection:at:2',
      'hidden:start',
      'giftsGiven:start',
    ]);
    expect((await getCollectionOrder(db, FAN))?.map((entry) => entry.itemKey)).toEqual([
      'a1',
      'a2',
      'a3',
      'a4',
    ]);
  });

  it('stores your hidden items, still yours, and your gifts, not yours', async () => {
    const bandcamp = fakeBandcamp({
      collection: [1, 2],
      wishlist: [],
      hidden: [3, 4, 5],
      giftsGiven: [6],
    });

    await syncMe(deps(bandcamp.fetchJson), me, 'full');

    expect((await getOwnerList(db, FAN, 'hidden')).map((entry) => entry.itemKey)).toEqual([
      'a3',
      'a4',
      'a5',
    ]);
    const [gift] = await getOwnerList(db, FAN, 'giftsGiven');
    expect(gift?.card?.gift).toEqual({ id: 60, to: null });
    expect(await ownedItemKeys(db, FAN, 'collection')).toEqual(
      new Set(['a1', 'a2', 'a3', 'a4', 'a5']),
    );
    expect(await db.items.get('a6')).toBeDefined();
    // Pages of two: the hidden list needed a second request.
    expect(bandcamp.requests).toContain('hidden:at:2');
  });

  it('keeps a gift’s tags through a full sync while it’s in your gifts list', async () => {
    const bandcamp = fakeBandcamp({ collection: [], wishlist: [], giftsGiven: [6] });
    await syncMe(deps(bandcamp.fetchJson), me, 'full');
    const tag = await createTag(db, 'presents');
    if (!tag.ok) throw new Error(tag.reason);
    await assignItemTag(db, tag.tag.id, ['a6'], 'add');

    await syncMe(deps(bandcamp.fetchJson), me, 'full');

    expect((await db.itemTags.get('a6'))?.tagIds).toEqual([tag.tag.id]);
  });

  it('reads the collection in full once when its order has no cards yet', async () => {
    await syncMe(deps(fakeBandcamp({ collection: [1, 2, 3], wishlist: [] }).fetchJson), me, 'full');
    const order = (await getCollectionOrder(db, FAN)) ?? [];
    await db.collectionOrder.update(FAN, {
      entries: order.map(({ itemId, itemKey }) => ({ itemId, itemKey })),
    });
    const bandcamp = fakeBandcamp({ collection: [1, 2, 3], wishlist: [] });

    await syncMe(deps(bandcamp.fetchJson), me, 'incremental');

    expect(bandcamp.requests.filter((request) => request.startsWith('collection'))).toEqual([
      'collection:start',
      'collection:at:2',
    ]);
    expect((await getCollectionOrder(db, FAN))?.every((entry) => entry.card)).toBe(true);
  });

  it('drops wishlist items that were removed, on a full sync', async () => {
    await syncMe(deps(fakeBandcamp({ collection: [], wishlist: [10, 11] }).fetchJson), me, 'full');

    await syncMe(deps(fakeBandcamp({ collection: [], wishlist: [11] }).fetchJson), me, 'full');

    expect(await ownedItemKeys(db, FAN, 'wishlist')).toEqual(new Set(['a11']));
  });

  it('keeps tags on wishlist items across syncs, and drops them with items that left', async () => {
    await syncMe(deps(fakeBandcamp({ collection: [], wishlist: [10, 11] }).fetchJson), me, 'full');
    const created = await createTag(db, 'dub');
    if (!created.ok) throw new Error(created.reason);
    await assignItemTag(db, created.tag.id, ['a10', 'a11'], 'add');

    await syncMe(deps(fakeBandcamp({ collection: [], wishlist: [11] }).fetchJson), me, 'full');

    expect((await getItemTags(db, FAN, 'a11'))?.tagIds).toEqual([created.tag.id]);
    expect(await db.itemTags.get('a10')).toBeUndefined();
  });

  it('keeps wishlist tags when the wishlist is hidden', async () => {
    await syncMe(deps(fakeBandcamp({ collection: [], wishlist: [10] }).fetchJson), me, 'full');
    const created = await createTag(db, 'dub');
    if (!created.ok) throw new Error(created.reason);
    await assignItemTag(db, created.tag.id, ['a10'], 'add');

    await syncMe(deps(fakeBandcamp({ collection: [], wishlist: 'hidden' }).fetchJson), me, 'full');

    expect((await getItemTags(db, FAN, 'a10'))?.tagIds).toEqual([created.tag.id]);
  });

  it('keeps tags on hidden releases when the hidden list fails to sync', async () => {
    const full = fakeBandcamp({ collection: [1], wishlist: [], hidden: [3] });
    await syncMe(deps(full.fetchJson), me, 'full');
    const created = await createTag(db, 'dub');
    if (!created.ok) throw new Error(created.reason);
    await assignItemTag(db, created.tag.id, ['a3'], 'add');

    const failing: SyncDeps['fetchJson'] = async (request) => {
      if (request.url.endsWith('hidden_items')) throw new Error('network');
      return full.fetchJson(request);
    };
    await syncMe(deps(failing), me, 'full');

    expect(await db.itemTags.get('a3')).toMatchObject({ tagIds: [created.tag.id] });
  });

  it('moves a bought wishlist item to the collection', async () => {
    await syncMe(deps(fakeBandcamp({ collection: [], wishlist: [10] }).fetchJson), me, 'full');

    const added = await syncMe(
      deps(fakeBandcamp({ collection: [10], wishlist: [10] }).fetchJson),
      me,
      'full',
    );

    expect(await ownedItemKeys(db, FAN, 'collection')).toContain('a10');
    expect(added).toEqual(['a10']);
    // Since when it was wished for outlives the wishlist row (decisions §44).
    expect(await wishlistMarksOf(db, FAN)).toEqual([
      { fanId: FAN, itemKey: 'a10', since: Date.UTC(2026, 9, 19, 17, 18, 45) },
    ]);
  });

  it('marks nothing for a purchase that was never on your wishlist', async () => {
    await syncMe(deps(fakeBandcamp({ collection: [1], wishlist: [] }).fetchJson), me, 'full');
    expect(await wishlistMarksOf(db, FAN)).toEqual([]);
  });

  it('keeps the tags of a wishlist item once you own it', async () => {
    await syncMe(deps(fakeBandcamp({ collection: [], wishlist: [10, 11] }).fetchJson), me, 'full');
    const created = await createTag(db, 'dub');
    if (!created.ok) throw new Error(created.reason);
    await assignItemTag(db, created.tag.id, ['a10', 'a11'], 'add');

    // a10 was bought, a11 was taken off the wishlist.
    await syncMe(deps(fakeBandcamp({ collection: [10], wishlist: [] }).fetchJson), me, 'full');

    expect(await db.itemTags.toCollection().primaryKeys()).toEqual(['a10']);
  });

  it('still syncs the collection when the wishlist is hidden', async () => {
    await syncMe(
      deps(fakeBandcamp({ collection: [1, 2], wishlist: 'hidden' }).fetchJson),
      me,
      'full',
    );

    expect(await countOwnership(db, FAN, 'collection')).toBe(2);
    expect((await getMe(db))?.syncedAt).toBe(1000);
  });

  it('fails without marking a sync when the collection errors', async () => {
    const failing = async () => ({ error: true });

    await expect(syncMe(deps(failing), me, 'full')).rejects.toThrow();
    expect((await getMe(db))?.syncedAt).toBeNull();
  });
});
