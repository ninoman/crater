import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EntryCard } from '../../bandcamp';
import { CraterDb } from '../schema';
import {
  getCollectionOrder,
  getOwnerList,
  moveHiddenEntries,
  putCollectionOrder,
  putNote,
  putOwnerList,
} from './collectionOrder';

const ME = 7;
let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

const keys = (entries: { itemKey: string | null }[] | null) =>
  entries?.map((entry) => entry.itemKey);

describe('collection order and its side lists', () => {
  it('writes each list without touching the others', async () => {
    await putOwnerList(db, ME, 'hidden', [{ itemId: 3, itemKey: 'a3' }]);
    await putCollectionOrder(db, ME, [{ itemId: 1, itemKey: 'a1' }]);
    await putOwnerList(db, ME, 'giftsGiven', [{ itemId: 4, itemKey: 'a4' }]);

    expect(keys(await getCollectionOrder(db, ME))).toEqual(['a1']);
    expect(keys(await getOwnerList(db, ME, 'hidden'))).toEqual(['a3']);
    expect(keys(await getOwnerList(db, ME, 'giftsGiven'))).toEqual(['a4']);
  });

  it('is empty before a sync read a side list', async () => {
    expect(await getOwnerList(db, ME, 'hidden')).toEqual([]);
  });
});

describe('moveHiddenEntries', () => {
  beforeEach(async () => {
    await putCollectionOrder(db, ME, [
      { itemId: 1, itemKey: 'a1' },
      { itemId: 2, itemKey: 'a2' },
      { itemId: 5, itemKey: null },
    ]);
    await putOwnerList(db, ME, 'hidden', [{ itemId: 3, itemKey: 'a3' }]);
  });

  it('moves a hidden release to the top of the hidden list', async () => {
    await moveHiddenEntries(db, ME, 'a2', true);

    expect(keys(await getCollectionOrder(db, ME))).toEqual(['a1', null]);
    expect(keys(await getOwnerList(db, ME, 'hidden'))).toEqual(['a2', 'a3']);
  });

  it('moves an unhidden release to the top of the collection', async () => {
    await moveHiddenEntries(db, ME, 'a3', false);

    expect(keys(await getCollectionOrder(db, ME))).toEqual(['a3', 'a1', 'a2', null]);
    expect(await getOwnerList(db, ME, 'hidden')).toEqual([]);
  });
});

describe('putNote', () => {
  const card: EntryCard = {
    why: null,
    featuredTrack: null,
    favoriteIsCustom: false,
    tracks: [],
    downloadUrl: null,
    isPrivate: false,
    gift: null,
  };

  it('keeps a hide that finished while the note was posting', async () => {
    await putCollectionOrder(db, ME, [
      { itemId: 1, itemKey: 'a1', card },
      { itemId: 2, itemKey: 'a2', card },
    ]);
    await moveHiddenEntries(db, ME, 'a1', true);

    await putNote(db, ME, 'a2', { why: 'deep', favoriteTrackId: null });

    expect(keys(await getOwnerList(db, ME, 'hidden'))).toEqual(['a1']);
    const order = await getCollectionOrder(db, ME);
    expect(keys(order)).toEqual(['a2']);
    expect(order?.[0]?.card?.why).toBe('deep');
  });
});
