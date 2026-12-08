import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BandcampRequest } from '../bandcamp';
import { CraterDb, getMe, purchasesOf, saveViewer, type MeRecord } from '../db';
import type { SyncDeps } from './syncMe';
import { syncPurchases } from './syncPurchases';

const FAN = 77;
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 6);

function rawLine(saleItemId: number) {
  return {
    sale_item_id: saleItemId,
    item_id: saleItemId,
    sale_item_type: 't',
    unit_price: 1.5,
    quantity: 1,
    currency: 'EUR',
    payment_date: new Date(NOW - saleItemId * DAY).toUTCString(),
    selling_band_id: 3,
    seller_name: 'Label',
  };
}

/** Serves the Purchases endpoint from a newest-first list of sale ids, ten a page. */
function fakeOrderHistory(ids: number[]) {
  const requests: (string | null)[] = [];
  const fetchJson = async ({ init }: BandcampRequest) => {
    const body = JSON.parse(String(init.body)) as { last_token?: string; crumb?: string };
    if (!body.crumb) return { error: 'invalid_crumb', crumb: 'C' };
    requests.push(body.last_token ?? null);
    const offset = body.last_token ? Number(body.last_token) : 0;
    const page = ids.slice(offset, offset + 10);
    return { items: page.map(rawLine), last_token: page.length ? String(offset + 10) : null };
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

function deps(fetchJson: SyncDeps['fetchJson'], pauses: number[] = []): SyncDeps {
  return {
    db,
    fetchJson,
    batchSize: 20,
    pause: async () => void pauses.push(1),
    now: () => NOW,
    onProgress: () => {},
    onFollowingProgress: () => {},
    onPurchasesProgress: () => {},
    onStep: () => {},
    purchasesFirst: () => false,
  };
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('syncPurchases', () => {
  it('reads your whole history the first time, pausing between pages', async () => {
    const bandcamp = fakeOrderHistory(range(1, 25));
    const pauses: number[] = [];

    await syncPurchases(deps(bandcamp.fetchJson, pauses), me, 'incremental');

    expect(await purchasesOf(db, FAN)).toHaveLength(25);
    expect(bandcamp.requests).toEqual([null, '10', '20', '30']);
    expect(pauses).toHaveLength(3);
  });

  it('then reads only until a page of purchases it already has', async () => {
    await syncPurchases(deps(fakeOrderHistory(range(1, 25)).fetchJson), me, 'incremental');
    const bandcamp = fakeOrderHistory([100, ...range(1, 25)]);

    await syncPurchases(deps(bandcamp.fetchJson), { ...me, purchasesRead: true }, 'incremental');

    expect(bandcamp.requests).toEqual([null, '10']);
    expect(await purchasesOf(db, FAN)).toHaveLength(26);
  });

  it('reads everything again on a full sync', async () => {
    await syncPurchases(deps(fakeOrderHistory(range(1, 25)).fetchJson), me, 'incremental');
    const bandcamp = fakeOrderHistory(range(1, 25));

    await syncPurchases(deps(bandcamp.fetchJson), me, 'full');

    expect(bandcamp.requests).toEqual([null, '10', '20', '30']);
  });

  it('keeps the owner count of a recent buy, as first seen', async () => {
    await db.items.bulkPut([
      { itemKey: 't1', title: 'One', artist: 'A', bandId: 3, supporterCount: 12 },
      { itemKey: 't30', title: 'Old', artist: 'A', bandId: 3, supporterCount: 40 },
    ]);
    await syncPurchases(deps(fakeOrderHistory([1, 30]).fetchJson), me, 'incremental');
    await db.items.update('t1', { supporterCount: 99 });
    await syncPurchases(deps(fakeOrderHistory([1, 30]).fetchJson), me, 'full');

    const rows = await purchasesOf(db, FAN);
    expect(rows.find((p) => p.saleItemId === 1)?.ownersAtPurchase).toBe(12);
    // Bought a month before it was first seen: today's count would say nothing about then.
    expect(rows.find((p) => p.saleItemId === 30)?.ownersAtPurchase).toBeNull();
  });

  it('marks your purchases read once the history is read to the end', async () => {
    expect((await getMe(db))?.purchasesRead).toBeUndefined();

    await syncPurchases(deps(fakeOrderHistory(range(1, 25)).fetchJson), me, 'incremental');

    expect((await getMe(db))?.purchasesRead).toBe(true);
  });

  it('reads to the end when the stored history was never read whole, as after an import', async () => {
    // The newest page is stored but the read never finished: an incremental sync would stop at it.
    await syncPurchases(deps(fakeOrderHistory(range(1, 10)).fetchJson), me, 'full');
    await db.me.update('self', { purchasesRead: undefined });
    const bandcamp = fakeOrderHistory(range(1, 25));

    await syncPurchases(deps(bandcamp.fetchJson), me, 'incremental');

    expect(bandcamp.requests).toEqual([null, '10', '20', '30']);
    expect(await purchasesOf(db, FAN)).toHaveLength(25);
  });

  it('leaves the mark unset when the read stops partway', async () => {
    const bandcamp = fakeOrderHistory(range(1, 25));
    const failing: SyncDeps['fetchJson'] = async (request) => {
      if (bandcamp.requests.length === 2) throw new Error('offline');
      return bandcamp.fetchJson(request);
    };

    await expect(syncPurchases(deps(failing), me, 'incremental')).rejects.toThrow('offline');

    expect((await getMe(db))?.purchasesRead).toBeUndefined();
  });
});
