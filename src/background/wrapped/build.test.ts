import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ME, NOW, on, purchase, seedYear, YEAR } from '../../../tests/wrappedDb';
import { CraterDb, markSynced, putPurchases } from '../../db';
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
