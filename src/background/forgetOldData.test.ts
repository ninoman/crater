import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CollectionItem, ItemKey, Supporter } from '../bandcamp';
import {
  CraterDb,
  enqueue,
  fanJob,
  type ItemRecord,
  putItems,
  putOwnership,
  replaceCrateMates,
  upsertSupporterFans,
} from '../db';
import { DAY_MS } from '../shared/time';
import { forgetOldData } from './forgetOldData';

const NOW = 400 * DAY_MS;
const WEEK = 7 * DAY_MS;
const MONTH = 30 * DAY_MS;

function record(itemKey: ItemKey): ItemRecord {
  return {
    itemKey,
    albumKey: null,
    title: 'Title',
    artist: 'Artist',
    bandId: 1,
    label: null,
    labelId: null,
    url: `https://artist.bandcamp.com/album/${itemKey}`,
    artId: null,
    tags: [],
    supporterCount: null,
    compilation: false,
  };
}

function owned(itemKey: ItemKey): CollectionItem {
  return {
    ...record(itemKey),
    purchaseKind: 'album',
    genreId: null,
    otherOwners: null,
    addedAt: null,
  };
}

function supporter(fanId: number): Supporter {
  return {
    fanId,
    username: `fan${fanId}`,
    name: `Fan ${fanId}`,
    imageId: null,
    token: `1:1700000000:${fanId}:0:1:0`,
    purchasedAt: null,
    isReviewer: false,
  };
}

function crateMate(fanId: number) {
  return {
    fanId,
    overlap: 1,
    jaccard: 0.1,
    score: 1,
    labelCluster: false,
    lately: null,
    yearAgo: null,
    latelyOverlap: 0,
    computedAt: 0,
  };
}

/** A fan last seen `daysAgo`, who alone owns release `a<fanId>`. */
async function seedFan(fanId: number, daysAgo: number) {
  const key = `a${fanId}` as ItemKey;
  await upsertSupporterFans(db, [supporter(fanId)], NOW - daysAgo * DAY_MS);
  await putItems(db, [record(key)]);
  await putOwnership(db, fanId, [owned(key)], 'collection');
}

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  await seedFan(1, 2); // seen this week
  await seedFan(2, 10); // seen this month
  await seedFan(3, 10); // a crate mate
  await seedFan(4, 10); // waiting for a scan
  await seedFan(5, 40); // past the daily cutoff
  await replaceCrateMates(db, [crateMate(3)], [crateMate(3)]);
  await enqueue(db, [fanJob(4)], 2, 0);
});

afterEach(async () => {
  await db.delete();
});

describe('forgetOldData', () => {
  it('with the daily cutoff forgets only fans past a month, and the releases only they owned', async () => {
    const forgot = await forgetOldData(db, {
      now: NOW,
      fanForgetMs: MONTH,
      catalogForgetMs: MONTH,
    });

    expect(forgot).toEqual({ fans: 1, items: 1 });
    expect(await db.fans.toCollection().primaryKeys()).toEqual([1, 2, 3, 4]);
    expect(await db.items.toCollection().primaryKeys()).toEqual(['a1', 'a2', 'a3', 'a4']);
  });

  it("with Free up space's 7 days also forgets last month's fans, keeping crate mates and the queue (decisions §68)", async () => {
    const forgot = await forgetOldData(db, { now: NOW, fanForgetMs: WEEK, catalogForgetMs: WEEK });

    expect(forgot).toEqual({ fans: 2, items: 2 });
    expect(await db.fans.toCollection().primaryKeys()).toEqual([1, 3, 4]);
    expect(await db.items.toCollection().primaryKeys()).toEqual(['a1', 'a3', 'a4']);
  });
});
