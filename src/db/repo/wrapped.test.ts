import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ME as me, on, seedYear, YEAR } from '../../../tests/wrappedDb';
import { CraterDb } from '../schema';
import { loadWrappedRows } from './wrapped';

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  await seedYear(db);
});

afterEach(async () => {
  await db.delete();
});

it('loads every row the scorers read', async () => {
  const rows = await loadWrappedRows(db, me, YEAR);

  expect(rows.own).toHaveLength(18);
  expect(rows.items.size).toBe(18);
  expect(rows.labelSellers).toEqual(new Set([600]));
  expect(rows.purchases).toHaveLength(17);
  expect(rows.heard.map((row) => row.source)).toEqual(['preview']);
  expect(rows.follows.map((row) => row.id)).toEqual([500]);
  expect(rows.followReleases.map((row) => row.itemKey)).toEqual(['a40']);
  expect(rows.ownTags).toEqual(new Map([['a1', ['Favs']]]));
  expect(rows.crowd).toEqual({ fans: 3, collections: 3 });
  expect(rows.hidden.releases).toEqual(new Set(['a99']));
});

it('takes a crate mate once, with the lately board’s score and their purchase times', async () => {
  const [mate, ...rest] = (await loadWrappedRows(db, me, YEAR)).crateMates;
  expect(rest).toEqual([]);
  expect(mate?.fan.fanId).toBe(2);
  expect(mate?.record.lately).toBe(0.5);
  expect(mate?.matchIds).toHaveLength(6);
});

it('times other buyers only of releases whose every owner is read', async () => {
  const { otherBuyers } = await loadWrappedRows(db, me, YEAR);
  // a1: 3 owners, all three read. a2–a6: 40 owners, only two of them read.
  expect([...otherBuyers.keys()]).toEqual(['a1']);
  expect(otherBuyers.get('a1')?.sort()).toEqual([on(0, 1), on(1, 20)].sort());
});

it('leaves out follows you unfollowed', async () => {
  await db.following.update(['band', 500], { unfollowed: true });
  expect((await loadWrappedRows(db, me, YEAR)).follows).toEqual([]);
});
