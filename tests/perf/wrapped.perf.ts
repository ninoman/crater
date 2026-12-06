// Building a heavy Wrapped year: 300 buys this year on top of an older collection, 1,000 wishlist
// items and 20,000 read fans. Every buy's owners are all read, so each one's other buyers are
// timed: the slowest path. fake-indexeddb is slower than Chrome's, so passing here leaves headroom.

import 'fake-indexeddb/auto';
import type { Table } from 'dexie';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { ItemKey } from '../../src/bandcamp';
import { wrappedBuilder } from '../../src/background/wrapped/build';
import { buildMatchIndex, CraterDb, type ItemRecord, type OwnershipRecord } from '../../src/db';
import { fan, item, ME, NOW, on, purchase, YEAR } from '../wrappedDb';
import { storedRows } from './stored';

const BUYS = 300;
const OLDER = 700;
const WISHLIST = 1_000;
const FANS = 20_000;
const ITEMS_PER_FAN = 50;
const CATALOG = 20_000;
const SEED_CHUNK = 2_000;
const BUDGET_MS = 1_000;

function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (id: number): ItemKey => `a${id}`;
let db: CraterDb;

beforeAll(async () => {
  db = new CraterDb(`perf-${crypto.randomUUID()}`);
  await db.open();
  const next = random(11);
  const rows: OwnershipRecord[] = [];
  const own = (fanId: number, id: number, addedAt: number, source: OwnershipRecord['source']) =>
    rows.push({ fanId, itemKey: key(id), matchKey: key(id), source, addedAt });

  for (let id = 0; id < BUYS; id++)
    own(ME, id, on(Math.floor((id * 12) / BUYS), 1 + (id % 28)), 'collection');
  for (let id = BUYS; id < BUYS + OLDER; id++)
    own(ME, id, on(id % 12, 1, YEAR - 1 - (id % 5)), 'collection');
  for (let id = 1_000; id < 1_000 + WISHLIST; id++) own(ME, id, on(id % 12, 2), 'wishlist');
  const owners = new Map<number, number>();
  for (let fanId = 100; fanId < 100 + FANS; fanId++) {
    const ids = new Set<number>();
    // Skewed towards low ids, so your buys are widely owned.
    while (ids.size < ITEMS_PER_FAN) ids.add(Math.floor(CATALOG * next() ** 3));
    for (const id of ids) {
      own(fanId, id, on(Math.floor(next() * 12), 1 + Math.floor(next() * 28)), 'collection');
      owners.set(id, (owners.get(id) ?? 0) + 1);
    }
  }
  const items: ItemRecord[] = Array.from({ length: CATALOG }, (_, id) =>
    item(id, {
      bandId: 500 + (id % 400),
      artist: `Artist ${id % 400}`,
      tags: ['ambient', 'techno', 'dub'].slice(id % 3),
      genreId: 1 + (id % 26),
      // Owner count as Crater read it, plus you for your buys.
      supporterCount: (owners.get(id) ?? 0) + (id < BUYS + OLDER ? 1 : 0),
      ...(id % 7 === 0 ? { label: `Label ${id % 30}`, labelId: 9_000 + (id % 30) } : {}),
    }),
  );
  const fans = [fan(ME), ...Array.from({ length: FANS }, (_, i) => fan(100 + i))];
  const crateMates = Array.from({ length: 50 }, (_, i) => ({
    fanId: 100 + i,
    overlap: 10,
    jaccard: 0.1,
    score: 50 - i,
    labelCluster: false,
    lately: i % 2 ? 0.3 : null,
    yearAgo: null,
    latelyOverlap: 5,
    computedAt: NOW,
  }));
  const stored = storedRows(items, rows);
  const index = buildMatchIndex(rows);
  for (const [table, records] of [
    [db.items, stored.items],
    [db.bands, stored.bands],
    [db.fanOwnership, stored.fanOwnership],
    [db.matchOwnership, stored.matchOwnership],
    [db.fanMatches, index.fanMatches],
    [db.matchOwners, index.matchOwners],
    [db.fans, fans],
    [db.crateMates, crateMates],
    [db.latelyCrateMates, crateMates.filter((mate) => mate.lately !== null)],
    [
      db.purchases,
      Array.from({ length: BUYS }, (_, id) =>
        purchase(id + 1, {
          itemKey: key(id),
          paidAt: on(Math.floor((id * 12) / BUYS), 1 + (id % 28)),
          sellerBandId: 500 + (id % 400),
          currency: id % 4 ? 'EUR' : 'USD',
        }),
      ),
    ],
    [
      db.heard,
      Array.from({ length: 2_000 }, (_, id) => ({
        matchKey: key(id + 500),
        heardAt: on(id % 12, 5),
        source: 'preview' as const,
      })),
    ],
    [
      db.following,
      Array.from({ length: 500 }, (_, i) => ({
        kind: 'band' as const,
        id: 500 + i,
        name: `Artist ${i}`,
        url: `https://a${i}.bandcamp.com`,
        imageId: null,
        location: ['Berlin, Germany', 'Leeds, UK', 'Osaka, Japan'][i % 3] ?? null,
        followedAt: on(i % 12, 3, YEAR - (i % 2)),
        tagIds: [],
        unfollowed: false,
      })),
    ],
  ] as const) {
    for (let start = 0; start < records.length; start += SEED_CHUNK) {
      await (table as Table).bulkPut(records.slice(start, start + SEED_CHUNK));
    }
  }
  await db.me.put({ id: 'self', fanId: ME, username: 'me', syncedAt: NOW });
});

afterAll(async () => {
  await db.delete();
});

it(`builds a ${BUYS}-buy year against ${FANS} fans in under ${BUDGET_MS} ms`, async () => {
  const started = performance.now();
  const result = await wrappedBuilder(db, () => NOW).get(YEAR);
  const took = performance.now() - started;
  console.log(`wrapped: ${Math.round(took)} ms`);
  expect(result.status).toBe('ready');
  expect(took).toBeLessThan(BUDGET_MS);
});
