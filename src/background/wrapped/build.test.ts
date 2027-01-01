import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  item,
  ME,
  NOW,
  on,
  own,
  purchase,
  putOwned,
  seedYear,
  YEAR,
} from '../../../tests/wrappedDb';
import { CraterDb, markSynced, putPurchases } from '../../db';
import { fanRows } from '../../db/repo/ownershipStore';
import type { ShownSlide } from '../../shared/wrapped';
import { wrappedBuilder } from './build';

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  await seedYear(db);
});

afterEach(async () => {
  await db.delete();
});

const builder = () =>
  wrappedBuilder(
    db,
    () => NOW,
    () => 'Europe/Berlin',
  );

async function summary() {
  const result = await builder().get(YEAR);
  if (result.status !== 'ready') throw new Error(`not ready: ${JSON.stringify(result)}`);
  return result.summary;
}

function slide<K extends ShownSlide['kind']>(
  slides: Awaited<ReturnType<typeof summary>>['slides'],
  kind: K,
): Extract<ShownSlide, { kind: K }> {
  const found = slides.find((s) => s.kind === kind);
  if (!found || found.hidden) throw new Error(`${kind} hidden`);
  return found as Extract<ShownSlide, { kind: K }>;
}

// Times show as local days: the seed is at local noon, so the golden holds in any time zone.
const localDays = (_key: string, value: unknown) =>
  typeof value === 'number' && value > 1e12
    ? new Date(value).toLocaleDateString('sv-SE') // YYYY-MM-DD
    : value;

it('builds the golden summary from the database', async () => {
  await expect(`${JSON.stringify(await summary(), localDays, 2)}\n`).toMatchFileSnapshot(
    './__golden__/summary.json',
  );
});

it('leaves hidden releases and non-release lines out', async () => {
  const { slides } = await summary();
  expect(slide(slides, 'year-in-records').buys).toEqual({ albums: 14, tracks: 0 });
  // 10 × €8 + 4 × $10 at €0.90, the gift card apart; a99 and the `other` line left out.
  expect(slide(slides, 'backed').spent).toEqual({ amount: 116, currency: 'EUR' });
  expect(slide(slides, 'backed').giftCards).toEqual({ amount: 20, currency: 'EUR' });
});

it('reads crate mates, early buys, previews and follows through', async () => {
  const { slides } = await summary();
  expect(slide(slides, 'crate-mate').fan.url).toBe('https://bandcamp.com/fan2');
  expect(slide(slides, 'early-supporter').picks[0]?.position).toBe(2);
  expect(slide(slides, 'found-through-crater').previewed).toBe(1);
  expect(slide(slides, 'follows').newFollows).toBe(1);
  expect(slide(slides, 'your-sound').genres.map((genre) => genre.name)).toEqual([
    'electronic',
    'ambient',
    'rock',
  ]);
});

it('carries the covers each slide shows', async () => {
  const { slides } = await summary();
  const keys = (covers: { itemKey: string }[]) => covers.map((cover) => cover.itemKey);
  for (const shown of slides) if (!shown.hidden) expect(shown.covers.length).toBeLessThanOrEqual(5);

  const mate = slide(slides, 'crate-mate');
  expect(mate.fan).toMatchObject({ name: 'Fan 2', username: 'fan2' });
  expect(mate.covers).toHaveLength(5);
  // Label Six got the most; your newest buys from it first.
  expect(keys(slide(slides, 'backed').mostBacked.covers)).toEqual(['a8', 'a7', 'a6']);
  expect(keys(slide(slides, 'top-artists').artists[0]?.covers ?? [])).toEqual(['a4', 'a3', 'a2']);
  const crowd = slide(slides, 'crowd');
  expect(crowd.faces.map((fan) => fan.username)).toEqual(['fan2']);
  expect(keys(crowd.covers)).toEqual(expect.arrayContaining(['a1']));
});

it('names a fan by username when they set no display name', async () => {
  await db.fans.update(2, { name: ' ' });
  const { slides } = await summary();
  expect(slide(slides, 'crate-mate').fan.name).toBe('fan2');
});

it('tells the same year in January, leaving out what came after it', async () => {
  const january = on(0, 2, YEAR + 1);
  const build = async () => {
    const result = await wrappedBuilder(
      db,
      () => january,
      () => 'Europe/Berlin',
    ).get(YEAR);
    if (result.status !== 'ready') throw new Error('not ready');
    return result.summary;
  };
  const before = await build();
  expect(before).toMatchObject({ year: YEAR, final: true });

  const later = on(0, 1, YEAR + 1);
  await putOwned(
    db,
    [item(70, { supporterCount: 1 }), item(71)],
    [
      // putOwned replaces a fan's rows, so every fan's go back in with the new ones.
      ...(await Promise.all([ME, 2, 3].map((id) => fanRows(db, id)))).flat(),
      own(ME, 'a70', later),
      own(ME, 'a71', later, 'wishlist'),
    ],
  );
  await putPurchases(db, ME, [purchase(70, { itemKey: 'a70', paid: 99, paidAt: later })], january);
  await db.bandReleases.put({
    bandId: 500,
    itemKey: 'a72',
    sellerId: 500,
    title: 'Next Year',
    artist: 'Artist A',
    artId: 72,
    releasedAt: later,
    firstSeenAt: later,
    baseline: false,
    url: 'https://artista.bandcamp.com/album/next-year',
    albumKey: null,
    preorder: false,
  });

  expect((await build()).slides).toEqual(before.slides);
});

describe('not enough data', () => {
  it('says so before the first sync', async () => {
    await db.me.update('self', { syncedAt: null });
    expect(await builder().get(YEAR)).toEqual({
      status: 'not-enough-data',
      reason: 'not-synced',
      buys: 0,
      needed: 10,
    });
  });

  it('waits for purchases a finished sync never read, as after an import', async () => {
    await db.me.update('self', { purchasesRead: undefined });
    expect(await builder().get(YEAR)).toMatchObject({ reason: 'not-synced' });
  });

  it('says so with fewer than 10 dated buys that year', async () => {
    expect(await builder().get(YEAR - 1)).toEqual({
      status: 'not-enough-data',
      reason: 'too-few-buys',
      buys: 2,
      needed: 10,
    });
  });
});

describe('cache', () => {
  it('keeps a result until your own sync adds purchases', async () => {
    const wrapped = builder();
    const first = await wrapped.get(YEAR);
    expect(await wrapped.get(YEAR)).toBe(first);

    await putPurchases(
      db,
      ME,
      [purchase(60, { kind: 'gift-card', paid: 5, paidAt: on(10, 1) })],
      NOW,
    );
    const second = await wrapped.get(YEAR);
    expect(second).not.toBe(first);
    expect(await wrapped.get(YEAR)).toBe(second);

    await markSynced(db, NOW);
    expect(await wrapped.get(YEAR)).not.toBe(second);
  });
});
