import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CollectionItem, ItemKey } from '../../bandcamp';
import {
  CraterDb,
  getMe,
  hide,
  markHeard,
  markSynced,
  putFollowing,
  putOwnership,
  replaceCrateMates,
  saveViewer,
  upsertCollectionItems,
  type CrateMateRecord,
} from '../../db';
import { computeForYou, type ForYouInput } from './forYou';

const ME = 1;

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

/** An album, or a track of `album`. `otherOwners` sets supporterCount to one more. */
function item(
  itemKey: ItemKey,
  patch: Partial<CollectionItem> = {},
  album: ItemKey | null = null,
): CollectionItem {
  return {
    itemKey,
    albumKey: album,
    title: `Title ${itemKey}`,
    artist: `Artist ${itemKey}`,
    bandId: 1,
    url: `https://artist.bandcamp.com/album/${itemKey}`,
    artId: 7,
    purchaseKind: album ? 'track' : 'album',
    label: null,
    labelId: null,
    genreId: null,
    otherOwners: null,
    addedAt: null,
    compilation: false,
    ...patch,
  };
}

async function own(fanId: number, items: CollectionItem[], source: 'collection' | 'wishlist') {
  await upsertCollectionItems(db, items);
  await putOwnership(db, fanId, items, source);
}

async function crateMates(
  scores: [fanId: number, score: number][],
  lately: CrateMateRecord[] = [],
) {
  await replaceCrateMates(
    db,
    scores.map(([fanId, score]) => ({
      fanId,
      overlap: 3,
      jaccard: 0.1,
      score,
      labelCluster: false,
      lately: null,
      yearAgo: null,
      latelyOverlap: 0,
      computedAt: 0,
    })),
    lately,
  );
}

function latelyCrateMate(fanId: number, lately: number | null): CrateMateRecord {
  return {
    fanId,
    overlap: 3,
    jaccard: 0.1,
    score: 1,
    labelCluster: false,
    lately,
    yearAgo: null,
    latelyOverlap: 1,
    computedAt: 0,
  };
}

const allTime = (topCrateMatesK: number): ForYouInput => ({
  mode: 'all',
  topCrateMatesK,
  latelyHalfLifeMonths: 6,
  followingBoost: true,
  ignoreCompilations: true,
  hideHeard: false,
  now: 0,
});

async function me() {
  await saveViewer(db, { fanId: ME, username: 'me' });
  await markSynced(db, 0);
  return getMe(db);
}

/**
 * Crate mates 10, 11 and 12 (scores 3, 2, 1) and crate mate 13 (0.5), who falls outside a top 3. Everything
 * in a10, a11 and a20 is something you own, wishlisted or hid.
 */
async function seed() {
  const a1 = item('a1', { otherOwners: 1021 });
  const a2 = item('a2', { otherOwners: 1 });
  const a3 = item('a3', { otherOwners: 5 });
  const a4 = item('a4');
  const a10 = item('a10');
  const a11 = item('a11');
  const a20 = item('a20');
  // Only a track of a5 has turned up, so the row shows the track.
  const t51 = item('t51', { otherOwners: 3 }, 'a5');
  await own(10, [a1, a2, a10, a20], 'collection');
  await own(11, [a1, a3, a10, a11, t51], 'collection');
  await own(12, [a1, a2, a3, a4], 'collection');
  await own(13, [item('a30')], 'collection');
  await own(ME, [a10, item('t42', {}, 'a4')], 'collection');
  await own(ME, [a11], 'wishlist');
  await hide(db, { kind: 'release', matchKey: 'a20' }, 0);
  await crateMates([
    [10, 3],
    [11, 2],
    [12, 1],
    [13, 0.5],
  ]);
}

describe('computeForYou', () => {
  it('ranks what your top crate mates own by crate mate score and rarity', async () => {
    await seed();

    const result = await computeForYou(db, await me(), allTime(3));

    // a2: 4 × 1/log2(4) = 2; a3: 3 × 1/3; a5: 2 × 1/log2(6) ≈ 0.77; a1: 6 × 1/10. a4 is out:
    // you own a track of it.
    expect(result.rows.map((row) => [row.matchKey, row.crateMates])).toEqual([
      ['a2', 2],
      ['a3', 2],
      ['a5', 1],
      ['a1', 3],
    ]);
    expect(result).toMatchObject({ basis: 'ready', crateMatesUsed: 3 });
  });

  it('down-weights a compilation your crate mates own, unless told not to', async () => {
    await seed();
    await upsertCollectionItems(db, [item('a3', { artist: 'Various Artists', compilation: true })]);
    const keys = async (input: ForYouInput) =>
      (await computeForYou(db, await me(), input)).rows.map((row) => row.matchKey);

    // a3's 1 halves to 0.5, below a5's ≈ 0.77 and a1's 0.6.
    expect(await keys(allTime(3))).toEqual(['a2', 'a5', 'a1', 'a3']);
    expect(await keys({ ...allTime(3), ignoreCompilations: false })).toEqual([
      'a2',
      'a3',
      'a5',
      'a1',
    ]);
  });

  it('dresses rows for display', async () => {
    await seed();

    const { rows } = await computeForYou(db, await me(), allTime(3));

    expect(rows[0]).toEqual({
      matchKey: 'a2',
      title: 'Title a2',
      artist: 'Artist a2',
      label: null,
      url: 'https://artist.bandcamp.com/album/a2',
      coverUrl: 'https://f4.bcbits.com/img/a7_7.jpg',
      crateMates: 2,
      supporters: 2,
      bestCrateMateRank: 1,
      lastBoughtAt: null,
      followed: null,
      heard: false,
      // Every seed item is sold by account 1 under a different artist: a label's account.
      hide: { band: null, label: { kind: 'label', labelId: 1, name: 'artist' } },
    });
    expect(rows.find((row) => row.matchKey === 'a5')?.title).toBe('Title t51');
  });

  it('leaves out a hidden artist and a hidden label, and fills the list from below', async () => {
    await seed();
    await upsertCollectionItems(db, [
      item('a2', { otherOwners: 1, bandId: 5 }),
      item('t51', { otherOwners: 3, labelId: 6 }, 'a5'),
    ]);
    await hide(db, { kind: 'band', bandId: 5, name: 'Artist a2' }, 0);
    await hide(db, { kind: 'label', labelId: 6, name: 'Label' }, 0);

    const { rows } = await computeForYou(db, await me(), allTime(3));

    expect(rows.map((row) => row.matchKey)).toEqual(['a3', 'a1']);
  });

  it('flags heard rows, and leaves them out only when asked', async () => {
    await seed();
    await markHeard(db, 'a2', 'preview', 0);
    await markHeard(db, 'a20', 'manual', 0);

    const shown = await computeForYou(db, await me(), allTime(3));
    const left = await computeForYou(db, await me(), { ...allTime(3), hideHeard: true });

    expect(shown.rows.map((row) => [row.matchKey, row.heard])).toEqual([
      ['a2', true],
      ['a3', false],
      ['a5', false],
      ['a1', false],
    ]);
    // a20 is hidden and heard: out either way.
    expect(left.rows.map((row) => row.matchKey)).toEqual(['a3', 'a5', 'a1']);
  });

  it('names a followed label behind a track-only release, nudging without reordering', async () => {
    await seed();
    await upsertCollectionItems(db, [item('t51', { otherOwners: 3, labelId: 9 }, 'a5')]);
    await putFollowing(db, [
      { kind: 'band', id: 9, name: 'Label', url: '', imageId: null, location: null, followedAt: 0 },
    ]);

    // a5 ≈ 0.77 × 1.25 ≈ 0.96 stays just behind a3's 1.
    const { rows } = await computeForYou(db, await me(), allTime(3));
    expect(rows.map((row) => [row.matchKey, row.followed])).toEqual([
      ['a2', null],
      ['a3', null],
      ['a5', 'Label'],
      ['a1', null],
    ]);

    const off = await computeForYou(db, await me(), { ...allTime(3), followingBoost: false });
    expect(off.rows.every((row) => row.followed === null)).toBe(true);
  });

  it('reads only the top K crate mates', async () => {
    await seed();

    const result = await computeForYou(db, await me(), allTime(4));

    expect(result.crateMatesUsed).toBe(4);
    expect(result.rows.map((row) => row.matchKey)).toContain('a30');
  });

  it('holds back a third release by the same artist', async () => {
    const releases = [1, 2, 3, 4].map((n) => item(`a${n}`, { artist: n === 4 ? 'Other' : 'Same' }));
    // Without the rule: a1, a2, a3 (two crate mates each), then a4.
    await own(10, releases, 'collection');
    await own(11, releases.slice(0, 3), 'collection');
    await crateMates([
      [10, 1],
      [11, 1],
    ]);

    const { rows } = await computeForYou(db, await me(), allTime(30));

    expect(rows.map((row) => row.matchKey)).toEqual(['a1', 'a2', 'a4', 'a3']);
  });

  it('says why there is nothing to show', async () => {
    expect(await computeForYou(db, undefined, allTime(30))).toEqual({
      basis: 'no-viewer',
      rows: [],
      limit: 30,
      crateMatesUsed: 0,
    });
    expect(await computeForYou(db, await me(), allTime(30))).toEqual({
      basis: 'ready',
      rows: [],
      limit: 30,
      crateMatesUsed: 0,
    });
  });
});

describe('computeForYou, Fresh', () => {
  const DAY = 86_400_000;
  const NOW = 1000 * DAY;
  const fresh = (topCrateMatesK = 30): ForYouInput => ({
    mode: 'fresh',
    topCrateMatesK,
    latelyHalfLifeMonths: 6,
    followingBoost: true,
    ignoreCompilations: true,
    hideHeard: false,
    now: NOW,
  });
  const bought = (key: ItemKey, daysAgo: number | null) =>
    item(key, { addedAt: daysAgo === null ? null : NOW - daysAgo * DAY });

  it('draws on lately crate mates and ranks recent buys above old ones', async () => {
    // Crate mate 10 is a top all-time crate mate with nothing lately; crate mates 20 and 21 are lately crate mates.
    await own(10, [bought('a9', 5)], 'collection');
    await own(
      20,
      [bought('a1', 10), bought('a2', 300), bought('a3', 400), bought('a4', null)],
      'collection',
    );
    await own(21, [bought('a2', 200), bought('a5', 3)], 'collection');
    await own(ME, [bought('a5', 50)], 'collection');
    await crateMates(
      [[10, 5]],
      [latelyCrateMate(20, 2), latelyCrateMate(21, 1), latelyCrateMate(22, null)],
    );

    const result = await computeForYou(db, await me(), fresh());

    // a1: 2 × fade(10 days) ≈ 1.92; a2: 2 × fade(300) + 1 × fade(200) ≈ 0.64. a3 is over a year
    // old, a4 undated, a5 yours, a9 from an all-time crate mate only.
    expect(result.rows.map((row) => [row.matchKey, row.crateMates, row.lastBoughtAt])).toEqual([
      ['a1', 1, NOW - 10 * DAY],
      ['a2', 2, NOW - 200 * DAY],
    ]);
    expect(result.crateMatesUsed).toBe(2);
  });

  it('leaves out heard releases and hidden artists in Fresh too', async () => {
    await own(
      20,
      [bought('a1', 10), bought('a2', 30), item('a3', { bandId: 5, addedAt: NOW - DAY })],
      'collection',
    );
    await crateMates([], [latelyCrateMate(20, 2)]);
    await markHeard(db, 'a1', 'bandcamp', 0);
    await hide(db, { kind: 'band', bandId: 5, name: 'Artist a3' }, 0);

    const { rows } = await computeForYou(db, await me(), { ...fresh(), hideHeard: true });

    expect(rows.map((row) => row.matchKey)).toEqual(['a2']);
  });

  it('says there are no lately crate mates yet', async () => {
    await own(10, [bought('a1', 5)], 'collection');
    await crateMates([[10, 5]]);

    expect(await computeForYou(db, await me(), fresh())).toEqual({
      basis: 'ready',
      rows: [],
      limit: 30,
      crateMatesUsed: 0,
    });
  });
});
