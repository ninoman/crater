import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { item, ME, NOW, on, own, putOwned, YEAR } from '../../../tests/wrappedDb';
import { CraterDb, enqueueAt, saveReleaseSupporters } from '../../db';
import { SEED, TAG_READS } from './priority';
import { queueTagReads } from './tagReads';

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  await putOwned(
    db,
    [
      item(1),
      item(2),
      item(3, { tags: ['dub'] }),
      item(4, { tagsRead: true }),
      item(5),
      item(6),
      item(7),
    ],
    [
      own(ME, 'a1', on(2, 1)),
      own(ME, 'a2', on(5, 1)),
      own(ME, 'a3', on(5, 1)),
      own(ME, 'a4', on(5, 1)),
      own(ME, 'a5', on(5, 1)),
      own(ME, 'a6', on(5, 1, YEAR - 1)),
      own(ME, 'a7', on(5, 1), 'wishlist'),
    ],
  );
  // a5's supporter list was read, and its page with it.
  await saveReleaseSupporters(db, 'a5', [], NOW);
});

afterEach(async () => {
  await db.delete();
});

it("queues a page read for this year's buys whose tags were never read, newest first", async () => {
  expect(await queueTagReads(db, ME, NOW)).toBe(2);

  const jobs = await db.queue.orderBy('[priority+nextAttemptAt+rank]').toArray();
  expect(jobs.map((job) => [job.target, job.priority])).toEqual([
    ['a2', TAG_READS],
    ['a1', TAG_READS],
  ]);
});

it("still reads last year's buys in January", async () => {
  expect(await queueTagReads(db, ME, on(0, 2, YEAR + 1))).toBe(2);
});

it('leaves a release the seed already queued at its place', async () => {
  await enqueueAt(
    db,
    [{ spec: { kind: 'release', target: 'a1', url: 'https://x.bandcamp.com/album/a' }, at: 0 }],
    SEED,
  );
  await queueTagReads(db, ME, NOW);
  expect((await db.queue.toArray()).map((job) => [job.target, job.priority]).sort()).toEqual([
    ['a1', SEED],
    ['a2', TAG_READS],
  ]);
});
