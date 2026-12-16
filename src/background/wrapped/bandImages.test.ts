import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fixtureJson } from '../../../tests/fixtures';
import { CraterDb, getItem, putFollowing, putItems } from '../../db';
import { bandImages } from './bandImages';

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  await putFollowing(db, [
    { kind: 'band', id: 1, name: 'A', url: 'a', imageId: 42, location: null, followedAt: 1 },
  ]);
});

afterEach(async () => {
  await db.delete();
});

it("uses a followed account's picture, and reads band_details once for one you don't follow", async () => {
  const fetchJson = vi.fn(async () => fixtureJson('band_details-label.json'));
  const images = bandImages(db, fetchJson);
  expect(await images([1, 2])).toEqual([
    { bandId: 1, url: 'https://f4.bcbits.com/img/0000000042_2.jpg' },
    { bandId: 2, url: 'https://f4.bcbits.com/img/0013000818_2.jpg' },
  ]);
  await images([2]);
  expect(fetchJson).toHaveBeenCalledOnce();
});

it('keeps the release dates band_details carries on items we have (decisions §62)', async () => {
  await putItems(db, [
    {
      itemKey: 'a376626074',
      albumKey: null,
      title: 'CAUSE & EFFECT VOL.1',
      artist: 'Michael J. Blood',
      bandId: 885044373,
      label: null,
      labelId: null,
      url: 'https://mjblood.bandcamp.com/album/cause-effect-vol-1',
      artId: null,
      tags: [],
      supporterCount: null,
      compilation: false,
    },
  ]);
  await bandImages(db, async () => fixtureJson('band_details-label.json'))([2]);
  expect((await getItem(db, 'a376626074'))?.releaseDate).toBe(Date.UTC(2026, 9, 23));
});

it('answers null when the read fails, and asks for at most five accounts', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const fetchJson = vi.fn(async () => {
    throw new Error('429');
  });
  const answer = await bandImages(db, fetchJson)([3, 3, 4, 5, 6, 7, 8]);
  expect(answer.map((image) => image.bandId)).toEqual([3, 4, 5, 6, 7]);
  expect(answer.every((image) => image.url === null)).toBe(true);
});
