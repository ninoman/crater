import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseFanPage, type CollectionItem } from '../bandcamp';
import { fixtureText } from '../../tests/fixtures';
import { itemFromCollection, ownershipFromCollection } from './mappers';
import { fanRows, getItem, matchRows, putItems, readItems } from './repo';
import { CraterDb } from './schema';
import { putOwnershipRows } from '../../tests/ownership';

const album: CollectionItem = {
  itemKey: 'a100',
  albumKey: null,
  title: 'Album',
  artist: 'Artist',
  bandId: 1,
  url: 'https://artist.bandcamp.com/album/album',
  artId: null,
  purchaseKind: 'album',
  label: null,
  labelId: null,
  genreId: null,
  otherOwners: 11,
  addedAt: null,
  compilation: false,
};
const trackFromAlbum: CollectionItem = {
  ...album,
  itemKey: 't101',
  albumKey: 'a100',
  purchaseKind: 'track',
};

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

describe('CraterDb', () => {
  it('stores items and ownership mapped from a real fan page', async () => {
    const page = parseFanPage(fixtureText('fan-page.html'));
    await putItems(db, page.firstItems.map(itemFromCollection));
    await putOwnershipRows(
      db,
      page.firstItems.map((item) => ownershipFromCollection(page.fanId, item, 'collection')),
    );

    expect(await fanRows(db, page.fanId)).toHaveLength(10);
    expect((await getItem(db, 'a3149089081'))?.supporterCount).toBe(18412);
  });

  it('matches an album owner with a fan who owns one of its tracks', async () => {
    await putOwnershipRows(db, [
      ownershipFromCollection(1, album, 'collection'),
      ownershipFromCollection(2, trackFromAlbum, 'collection'),
    ]);

    const owners = await matchRows(db, 'a100');
    expect(owners.map((row) => row.fanId).sort()).toEqual([1, 2]);
  });

  it('rejects a duplicate queue job for the same target', async () => {
    const job = {
      kind: 'fan' as const,
      target: '42' as const,
      via: null,
      priority: 1,
      rank: 0,
      attempts: 0,
      nextAttemptAt: 0,
      cursor: null,
    };
    await db.queue.add(job);

    await expect(db.queue.add({ ...job })).rejects.toThrow();
  });

  it('gives fans from before v4 a last-seen time', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(3).stores({ fans: 'fanId, status, collectionFetchedAt' });
    const fan = {
      username: 'f',
      name: 'F',
      imageId: null,
      collectionSize: null,
      scannedItems: 0,
      status: 'queued',
    };
    await old.table('fans').bulkPut([
      { ...fan, fanId: 1, collectionFetchedAt: 500 },
      { ...fan, fanId: 2, collectionFetchedAt: null },
    ]);
    old.close();

    const upgraded = new CraterDb(name);
    const before = Date.now();
    const [scanned, queued] = await upgraded.fans.bulkGet([1, 2]);
    expect(scanned?.lastSeenAt).toBe(500);
    expect(queued?.lastSeenAt).toBeGreaterThanOrEqual(before);
    await upgraded.delete();
  });

  it('keys followings by kind and id, and indexes their tags', async () => {
    const row = {
      name: 'N',
      url: 'https://bandcamp.com/n',
      imageId: null,
      location: null,
      followedAt: 0,
      unfollowed: false,
    };
    await db.following.bulkPut([
      { ...row, kind: 'fan', id: 1, tagIds: [3, 4] },
      { ...row, kind: 'band', id: 1, tagIds: [4] },
    ]);

    expect(await db.following.count()).toBe(2);
    expect(await db.following.where('tagIds').equals(4).count()).toBe(2);
    expect(await db.following.where('kind').equals('fan').primaryKeys()).toEqual([['fan', 1]]);
  });

  it('rejects a second tag with the same name key', async () => {
    await db.tags.add({ name: 'Ambient', nameKey: 'ambient' });

    await expect(db.tags.add({ name: 'ambient', nameKey: 'ambient' })).rejects.toThrow();
  });

  it('keeps v4 data when adding the following tables in v5', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(4).stores({ hidden: 'matchKey' });
    await old.table('hidden').put({ matchKey: 'a1', hiddenAt: 5 });
    old.close();

    const upgraded = new CraterDb(name);
    expect(await upgraded.hides.get(['release', 'a1'])).toEqual({
      kind: 'release',
      key: 'a1',
      hiddenAt: 5,
    });
    expect(await upgraded.following.count()).toBe(0);
    expect(await upgraded.tags.count()).toBe(0);
    await upgraded.delete();
  });

  it('keeps v8 data when adding item tags in v9, and indexes them by tag', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(8).stores({ tags: '++id, &nameKey' });
    await old.table('tags').add({ name: 'dub', nameKey: 'dub' });
    old.close();

    const upgraded = new CraterDb(name);
    expect(await upgraded.tags.count()).toBe(1);
    await upgraded.itemTags.bulkPut([
      { itemKey: 'a1', tagIds: [1, 2] },
      { itemKey: 't2', tagIds: [2] },
    ]);
    expect(await upgraded.itemTags.where('tagIds').equals(2).primaryKeys()).toEqual(['a1', 't2']);
    await upgraded.delete();
  });

  it('flags compilations on v9 items from their artist and title in v11', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(9).stores({ items: 'itemKey, bandId, albumKey, labelId' });
    const url = 'https://b.bandcamp.com/album/x';
    await old.table('items').bulkAdd([
      { itemKey: 'a1', artist: 'Various Artists', title: 'Benefit', bandId: 1, url },
      { itemKey: 'a2', artist: 'Some Label', title: 'VA - Sampler', bandId: 1, url },
      { itemKey: 'a3', artist: 'Someone', title: 'LP', bandId: 1, url },
    ]);
    old.close();

    const upgraded = new CraterDb(name);
    const items = await readItems(upgraded, await upgraded.items.toArray());
    expect(items.map((item) => [item.itemKey, item.compilation])).toEqual([
      ['a1', true],
      ['a2', true],
      ['a3', false],
    ]);
    await upgraded.delete();
  });

  it('ranks v7 jobs at 0 and stages their fan cursors in v8', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(7).stores({ queue: '++id, &[kind+target], [priority+nextAttemptAt]' });
    const base = { priority: 1, attempts: 0, nextAttemptAt: 5 };
    await old.table('queue').bulkAdd([
      { ...base, kind: 'release', target: 'a1', url: 'u', cursor: null },
      { ...base, kind: 'fan', target: '2', cursor: { token: 't', scanned: 100 } },
      { ...base, kind: 'fan', target: '3', cursor: null },
    ]);
    old.close();

    const upgraded = new CraterDb(name);
    const jobs = await upgraded.queue.orderBy('[priority+nextAttemptAt+rank]').toArray();
    expect(jobs.map((job) => [job.target, job.rank])).toEqual([
      ['a1', 0],
      ['2', 0],
      ['3', 0],
    ]);
    expect(jobs[1]).toMatchObject({
      via: null,
      cursor: { stage: 'full', token: 't', scanned: 100 },
    });
    expect(jobs[2]).toMatchObject({ via: null, cursor: null });
    await upgraded.delete();
  });

  it('moves the v12 twins leaderboards into the crate mates tables in v13', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(12).stores({ twins: 'fanId, score', latelyTwins: 'fanId, lately' });
    await old.table('twins').bulkAdd([
      { fanId: 1, score: 3 },
      { fanId: 2, score: 1 },
    ]);
    await old.table('latelyTwins').add({ fanId: 2, lately: 0.5 });
    old.close();

    const upgraded = new CraterDb(name);
    await upgraded.open();
    expect(await upgraded.crateMates.orderBy('score').primaryKeys()).toEqual([2, 1]);
    expect(await upgraded.latelyCrateMates.toArray()).toEqual([{ fanId: 2, lately: 0.5 }]);
    expect(upgraded.tables.map((table) => table.name)).not.toContain('twins');
    expect([...upgraded.backendDB().objectStoreNames]).not.toContain('latelyTwins');
    await upgraded.delete();
  });

  it('moves v13 hidden releases into hides as release hides in v14, next to an empty heard', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(13).stores({ hidden: 'matchKey' });
    await old.table('hidden').bulkAdd([
      { matchKey: 'a1', hiddenAt: 5 },
      { matchKey: 't2', hiddenAt: 7 },
    ]);
    old.close();

    const upgraded = new CraterDb(name);
    await upgraded.open();
    expect(await upgraded.hides.toArray()).toEqual([
      { kind: 'release', key: 'a1', hiddenAt: 5 },
      { kind: 'release', key: 't2', hiddenAt: 7 },
    ]);
    expect(await upgraded.heard.count()).toBe(0);
    expect([...upgraded.backendDB().objectStoreNames]).not.toContain('hidden');
    // Artists and labels share the store, keyed apart by kind.
    await upgraded.hides.bulkAdd([
      { kind: 'band', key: 1, name: 'Artist', hiddenAt: 9 },
      { kind: 'label', key: 1, name: 'Label', hiddenAt: 9 },
    ]);
    expect(await upgraded.hides.count()).toBe(4);
    await upgraded.delete();
  });

  it('drops notes and prices in v18 and keeps your tags', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(17).stores({
      itemTags: 'itemKey, *tagIds',
      itemNotes: 'itemKey',
      itemPrices: 'itemKey',
    });
    await old.table('itemTags').add({ itemKey: 'a1', tagIds: [3] });
    await old.table('itemNotes').add({ itemKey: 'a1', text: 'x', rating: 2, updatedAt: 1 });
    old.close();

    const upgraded = new CraterDb(name);
    await upgraded.open();
    expect(await upgraded.itemTags.get('a1')).toEqual({ itemKey: 'a1', tagIds: [3] });
    expect([...upgraded.backendDB().objectStoreNames]).not.toContain('itemNotes');
    expect([...upgraded.backendDB().objectStoreNames]).not.toContain('itemPrices');
    await upgraded.delete();
  });

  it('keeps v24 data when adding the Wrapped tables in v25', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(24).stores({ heardTracks: 'matchKey', me: 'id' });
    await old.table('me').put({ id: 'self', fanId: 7, username: 'me', syncedAt: 5 });
    old.close();

    const upgraded = new CraterDb(name);
    await upgraded.open();
    expect((await upgraded.me.get('self'))?.syncedAt).toBe(5);
    expect(await upgraded.purchases.count()).toBe(0);
    await upgraded.purchases.put({
      saleItemId: 1,
      fanId: 7,
      itemKey: 'a1',
      kind: 'album',
      paid: 9,
      currency: 'EUR',
      paidAt: 1,
      sellerBandId: 2,
      sellerName: 'Label',
      gift: false,
      preorder: false,
      subscription: false,
      refunded: 0,
      ownersAtPurchase: null,
    });
    expect(await upgraded.purchases.where('fanId').equals(7).count()).toBe(1);
    expect(await upgraded.wishlistMarks.count()).toBe(0);
    expect(await upgraded.scanYears.count()).toBe(0);
    expect(await upgraded.listActions.count()).toBe(0);
    await upgraded.delete();
  });

  it('keeps v26 data when adding the catalogues cache in v27', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(26).stores({ me: 'id' });
    await old.table('me').put({ id: 'self', fanId: 7, username: 'me', syncedAt: 5 });
    old.close();

    const upgraded = new CraterDb(name);
    await upgraded.open();
    expect((await upgraded.me.get('self'))?.syncedAt).toBe(5);
    expect(await upgraded.catalogs.count()).toBe(0);
    await upgraded.delete();
  });

  it('keeps v27 data when adding the BPM table in v28', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(27).stores({ me: 'id' });
    await old.table('me').put({ id: 'self', fanId: 7, username: 'me', syncedAt: 5 });
    old.close();

    const upgraded = new CraterDb(name);
    await upgraded.open();
    expect((await upgraded.me.get('self'))?.syncedAt).toBe(5);
    expect(await upgraded.trackBpms.count()).toBe(0);
    await upgraded.delete();
  });

  describe('v26 drops the old ownership table', () => {
    /** A v25 database with one fan's rows packed, and the old table and its move as given. */
    async function upgradeFromV25(unmoved: object[], state: object | null): Promise<CraterDb> {
      const name = `test-${crypto.randomUUID()}`;
      const old = new Dexie(name);
      old.version(25).stores({
        ownership: '[fanId+itemKey], matchKey',
        ownershipMigration: 'id',
        fanOwnership: 'fanId',
        fanMatches: 'fanId',
        crateMates: 'fanId, score',
        me: 'id',
      });
      await old.table('fanOwnership').put({ fanId: 1, itemIds: Float64Array.from([1]) });
      await old.table('fanMatches').put({ fanId: 1, matchIds: Float64Array.from([1]) });
      await old.table('crateMates').put({ fanId: 1, score: 1 });
      await old.table('me').put({ id: 'self', fanId: 7, username: 'me', syncedAt: 5 });
      await old.table('ownership').bulkPut(unmoved);
      if (state) await old.table('ownershipMigration').put(state);
      old.close();
      const upgraded = new CraterDb(name);
      await upgraded.open();
      expect([...upgraded.backendDB().objectStoreNames]).not.toContain('ownership');
      expect([...upgraded.backendDB().objectStoreNames]).not.toContain('ownershipMigration');
      return upgraded;
    }
    const row = { fanId: 2, itemKey: 'a5', matchKey: 'a5', addedAt: null };

    it('keeps the packed tables once every row was moved', async () => {
      const upgraded = await upgradeFromV25([row], { id: 'state', phase: 'clear', after: null });
      expect(await upgraded.fanOwnership.count()).toBe(1);
      expect(await upgraded.fanMatches.count()).toBe(1);
      expect(await upgraded.crateMates.count()).toBe(1);
      await upgraded.delete();
    });

    it('clears what was derived from rows it never moved, keeping the rest', async () => {
      const upgraded = await upgradeFromV25([row], { id: 'state', phase: 'copy', after: 1 });
      expect(await upgraded.fanOwnership.count()).toBe(0);
      expect(await upgraded.fanMatches.count()).toBe(0);
      expect(await upgraded.crateMates.count()).toBe(0);
      expect((await upgraded.me.get('self'))?.syncedAt).toBe(5);
      await upgraded.delete();
    });

    it('clears the same for a database from before v21, which never flagged the move', async () => {
      const upgraded = await upgradeFromV25([row], null);
      expect(await upgraded.fanMatches.count()).toBe(0);
      await upgraded.delete();
    });
  });

  it('moves weekly follow reads behind the seed backlog in v19', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(18).stores({ queue: '++id, &[kind+target], [priority+nextAttemptAt+rank]' });
    const base = { attempts: 0, nextAttemptAt: 5, rank: 0, cursor: null };
    await old.table('queue').bulkAdd([
      { ...base, kind: 'followReleases', target: '1', priority: 2.75 },
      { ...base, kind: 'followReleases', target: '2', priority: 2 },
      { ...base, kind: 'release', target: 'a1', url: 'u', priority: 3 },
    ]);
    old.close();

    const upgraded = new CraterDb(name);
    const jobs = await upgraded.queue.toArray();
    expect(jobs.map((job) => [job.target, job.priority])).toEqual([
      ['1', 3.5],
      ['2', 2],
      ['a1', 3],
    ]);
    await upgraded.delete();
  });

  it('moves seed fan scans behind every seed list in v20', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(19).stores({ queue: '++id, &[kind+target], [priority+nextAttemptAt+rank]' });
    const base = { attempts: 0, rank: 1, cursor: null, via: null };
    await old.table('queue').bulkAdd([
      { ...base, kind: 'fan', target: '1', priority: 3, nextAttemptAt: -500 },
      { ...base, kind: 'fan', target: '2', priority: 3, nextAttemptAt: 9_000 },
      { ...base, kind: 'fan', target: '3', priority: 2, nextAttemptAt: -500 },
      { ...base, kind: 'release', target: 'a1', url: 'u', priority: 3, nextAttemptAt: -500 },
    ]);
    old.close();

    const upgraded = new CraterDb(name);
    const jobs = await upgraded.queue.toArray();
    expect(jobs.map((job) => [job.target, job.priority, job.nextAttemptAt])).toEqual([
      ['1', 3.25, 0],
      ['2', 3.25, 9_000],
      ['3', 2, -500],
      ['a1', 3, -500],
    ]);
    await upgraded.delete();
  });
});
