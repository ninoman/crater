import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { keyFromNumber, type CollectionItem, type ItemKey, type Supporter } from '../../bandcamp';
import { buildMatchIndex, fanMatchLists } from '../matchIndex';
import { CraterDb, type OwnershipRecord } from '../schema';
import { hiddenSets, hide } from './hidden';
import { getOwnerCounts } from './matchIndex';
import { addSupporterOwnership, putOwnership, removeOwnershipExcept } from './ownership';

function item(itemKey: ItemKey, albumKey: ItemKey | null = null): CollectionItem {
  return {
    itemKey,
    albumKey,
    title: 'Title',
    artist: 'Artist',
    bandId: 1,
    url: 'https://artist.bandcamp.com/album/title',
    artId: null,
    purchaseKind: albumKey ? 'track' : 'album',
    label: null,
    labelId: null,
    genreId: null,
    otherOwners: 3,
    addedAt: null,
    compilation: false,
  };
}

function supporter(fanId: number): Supporter {
  return {
    fanId,
    username: `fan${fanId}`,
    name: `Fan ${fanId}`,
    imageId: null,
    token: `1:1700000000:${fanId}:0:1:0`,
    purchasedAt: 1_700_000_000_000,
    isReviewer: false,
  };
}

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

async function matchesOf(fanId: number) {
  const record = await db.fanMatches.get(fanId);
  return record && [...record.matchIds].map(keyFromNumber);
}

describe('buildMatchIndex', () => {
  it('folds tracks into their album and leaves wishlists out', () => {
    const rows: OwnershipRecord[] = [
      { fanId: 1, itemKey: 'a1', matchKey: 'a1', source: 'collection', addedAt: null },
      { fanId: 1, itemKey: 't2', matchKey: 'a1', source: 'collection', addedAt: null },
      { fanId: 2, itemKey: 't3', matchKey: 'a1', source: 'collection', addedAt: null },
      { fanId: 2, itemKey: 'a9', matchKey: 'a9', source: 'wishlist', addedAt: null },
      { fanId: 3, itemKey: 'a9', matchKey: 'a9', source: 'wishlist', addedAt: null },
    ];
    const list = (...values: number[]) => Float64Array.from(values);

    expect(buildMatchIndex(rows)).toEqual({
      fanMatches: [
        {
          fanId: 1,
          matchIds: list(1),
          trackIds: list(-2),
          partialIds: list(),
          matchTimes: list(0),
        },
        {
          fanId: 2,
          matchIds: list(1),
          trackIds: list(-3),
          partialIds: list(1),
          matchTimes: list(0),
        },
      ],
      matchOwners: [{ matchId: 1, owners: 2 }],
    });
  });
});

describe('fanMatchLists', () => {
  it('keeps the newest purchase under each release, 0 when none is dated', () => {
    const rows: OwnershipRecord[] = [
      { fanId: 1, itemKey: 't2', matchKey: 'a1', source: 'collection', addedAt: 100 },
      { fanId: 1, itemKey: 'a1', matchKey: 'a1', source: 'collection', addedAt: 300 },
      { fanId: 1, itemKey: 't3', matchKey: 'a1', source: 'collection', addedAt: null },
      { fanId: 1, itemKey: 'a5', matchKey: 'a5', source: 'collection', addedAt: null },
      { fanId: 1, itemKey: 'a4', matchKey: 'a4', source: 'wishlist', addedAt: 900 },
    ];

    expect(fanMatchLists(rows)).toEqual({
      matchIds: Float64Array.from([1, 5]),
      trackIds: Float64Array.from([-3, -2]),
      partialIds: Float64Array.from([]),
      matchTimes: Float64Array.from([300, 0]),
    });
  });
});

describe('match index upkeep', () => {
  it('follows collection pages, counting a fan once per release', async () => {
    await putOwnership(db, 1, [item('a1'), item('t2', 'a1')], 'collection');
    await putOwnership(db, 1, [item('t3', 'a1'), item('a4')], 'collection');
    await putOwnership(db, 2, [item('a4')], 'collection');
    await putOwnership(db, 2, [item('a5')], 'wishlist');

    expect(await matchesOf(1)).toEqual(['a1', 'a4']);
    expect(await matchesOf(2)).toEqual(['a4']);
    expect(await getOwnerCounts(db, [1, 4, 5])).toEqual(
      new Map([
        [1, 1],
        [4, 2],
      ]),
    );
  });

  it('drops removed items and fans left with nothing', async () => {
    await putOwnership(db, 1, [item('a1'), item('a2')], 'collection');
    await putOwnership(db, 2, [item('a2')], 'collection');

    await removeOwnershipExcept(db, 1, 'collection', new Set(['a1']));
    await removeOwnershipExcept(db, 2, 'collection', new Set());

    expect(await matchesOf(1)).toEqual(['a1']);
    expect(await db.fanMatches.get(2)).toBeUndefined();
    expect(await getOwnerCounts(db, [1, 2])).toEqual(new Map([[1, 1]]));
  });

  it('adds supporters as owners of the release they are listed under', async () => {
    await addSupporterOwnership(db, { itemKey: 't7', albumKey: 'a6' }, [
      supporter(1),
      supporter(2),
    ]);

    expect(await matchesOf(1)).toEqual(['a6']);
    expect(await getOwnerCounts(db, [6])).toEqual(new Map([[6, 2]]));
  });
});

describe('hidden', () => {
  it('keeps the first hide time', async () => {
    await hide(db, { kind: 'release', matchKey: 'a1' }, 10);
    await hide(db, { kind: 'release', matchKey: 'a1' }, 20);

    expect((await hiddenSets(db)).releases).toEqual(new Set(['a1']));
    expect(await db.hides.get(['release', 'a1'])).toEqual({
      kind: 'release',
      key: 'a1',
      hiddenAt: 10,
    });
  });
});
