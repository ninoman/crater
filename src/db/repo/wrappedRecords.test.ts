import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Supporter } from '../../bandcamp';
import { CraterDb } from '../schema';
import { finishFanScan, upsertSupporterFans } from './fans';
import {
  bumpScanYear,
  getScanYear,
  keepWishlistMarks,
  listActionsSince,
  recordListAction,
  wishlistMarksOf,
} from './wrappedRecords';

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

const JAN = new Date(2026, 0, 2).getTime();
const NEXT_YEAR = new Date(2027, 0, 2).getTime();

function supporter(fanId: number): Supporter {
  return {
    fanId,
    username: `fan${fanId}`,
    name: `Fan ${fanId}`,
    imageId: null,
    token: '1:1:1:0:1:0',
    purchasedAt: null,
    isReviewer: false,
  };
}

describe('wishlist marks', () => {
  it('keeps the earliest date per release', async () => {
    await keepWishlistMarks(db, 1, [{ itemKey: 'a1', since: 50 }]);
    await keepWishlistMarks(db, 1, [
      { itemKey: 'a1', since: 80 },
      { itemKey: 'a2', since: 90 },
    ]);
    await keepWishlistMarks(db, 2, [{ itemKey: 'a1', since: 10 }]);

    expect(await wishlistMarksOf(db, 1)).toEqual([
      { fanId: 1, itemKey: 'a1', since: 50 },
      { fanId: 1, itemKey: 'a2', since: 90 },
    ]);
  });
});

describe('scan years', () => {
  it('adds up per calendar year', async () => {
    await bumpScanYear(db, JAN, { requests: 1 });
    await bumpScanYear(db, JAN, { requests: 2, releasesScanned: 1 });
    await bumpScanYear(db, NEXT_YEAR, { requests: 1 });

    expect(await getScanYear(db, 2026)).toEqual({
      year: 2026,
      requests: 3,
      fansDiscovered: 0,
      fansScanned: 0,
      releasesScanned: 1,
    });
    expect((await getScanYear(db, 2027))?.requests).toBe(1);
  });

  it('counts fans the first time a list shows them, and each finished scan', async () => {
    await upsertSupporterFans(db, [supporter(1), supporter(2)], JAN);
    await upsertSupporterFans(db, [supporter(2), supporter(3)], JAN);
    await finishFanScan(db, 1, 'done', 10, JAN);
    await finishFanScan(db, 2, 'error', 0, JAN);

    expect(await getScanYear(db, 2026)).toMatchObject({ fansDiscovered: 3, fansScanned: 1 });
  });
});

describe('list actions', () => {
  it('lists actions from a time on, oldest first', async () => {
    await recordListAction(db, { itemKey: 'a1', source: 'for-you', action: 'cart', at: 5 });
    await recordListAction(db, { itemKey: 'a2', source: 'stack', action: 'wishlist', at: 9 });

    expect(await listActionsSince(db, 6)).toMatchObject([
      { itemKey: 'a2', source: 'stack', action: 'wishlist', at: 9 },
    ]);
  });
});
