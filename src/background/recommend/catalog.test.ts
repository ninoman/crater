import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CatalogRelease, CollectionItem, ItemKey, Supporter } from '../../bandcamp';
import {
  CraterDb,
  finishFanScan,
  hide,
  putOwnership,
  saveReleaseSupporters,
  upsertCollectionItems,
  upsertReleasePageItem,
  upsertSupporterFans,
} from '../../db';
import type { ArtistCatalog } from '../../shared/catalog';
import { computeCatalogRows } from './catalog';

const ME = 1;
const ARTIST_ACCOUNT = 100;
const LABEL_ACCOUNT = 200;
let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

function item(itemKey: ItemKey, album: ItemKey | null = null): CollectionItem {
  return {
    itemKey,
    albumKey: album,
    title: `Title ${itemKey}`,
    artist: 'Artist',
    bandId: ARTIST_ACCOUNT,
    url: `https://artist.bandcamp.com/album/${itemKey}`,
    artId: 7,
    purchaseKind: album ? 'track' : 'album',
    label: null,
    labelId: null,
    genreId: null,
    otherOwners: null,
    addedAt: null,
    compilation: false,
  };
}

function release(itemKey: ItemKey, sellerId = ARTIST_ACCOUNT, host = 'artist'): CatalogRelease {
  return {
    itemKey,
    sellerId,
    title: `Title ${itemKey}`,
    artist: 'Artist',
    artId: 7,
    url: `https://${host}.bandcamp.com/${itemKey.startsWith('a') ? 'album' : 'track'}/${itemKey}`,
  };
}

function supporter(fanId: number): Supporter {
  return {
    fanId,
    username: `fan${fanId}`,
    name: `Fan ${fanId}`,
    imageId: null,
    token: `1:1:${fanId}:0:1:0`,
    purchasedAt: null,
    isReviewer: false,
  };
}

async function fan(fanId: number, items: CollectionItem[]) {
  await upsertCollectionItems(db, items);
  await upsertSupporterFans(db, [supporter(fanId)], 0);
  await putOwnership(db, fanId, items, 'collection');
  await finishFanScan(db, fanId, 'done', items.length, 0);
}

const catalog = (patch: Partial<ArtistCatalog>): ArtistCatalog => ({
  kind: 'artist',
  artist: 'Artist',
  releases: [],
  unproven: [],
  ambiguous: false,
  trustedBandIds: [ARTIST_ACCOUNT],
  pageOrder: [],
  dates: {},
  ...patch,
});

const rows = (c: ArtistCatalog, pageSellerId = ARTIST_ACCOUNT) =>
  computeCatalogRows(db, 'a1', c, ME, {
    albumBuyers: true,
    ignoreCompilations: true,
    pageSellerId,
  });

describe('computeCatalogRows', () => {
  it('ranks, folds tracks, keeps owned releases and drops this one and hidden ones', async () => {
    // a1's buyers: fans 10 and 11. Both own a2; fan 10 owns a track of a3. Fan 12 owns a4.
    await fan(10, [item('a1'), item('a2'), item('t31', 'a3')]);
    await fan(11, [item('a1'), item('a2')]);
    await fan(12, [item('a4')]);
    await saveReleaseSupporters(db, 'a1', [10, 11], 0);
    await putOwnership(db, ME, [item('a4')], 'collection');
    await hide(db, { kind: 'release', matchKey: 'a6' }, 0);

    const result = await rows(
      catalog({
        releases: [
          release('a1'),
          release('a5', LABEL_ACCOUNT, 'mord'),
          release('t31'),
          release('a3'),
          release('a4'),
          release('a2'),
          release('a6'),
        ],
        unproven: [release('a7', 999, 'other'), release('a2', 999, 'other')],
      }),
    );

    expect(result.map((r) => [r.matchKey, r.reason.kind])).toEqual([
      ['a2', 'bought'],
      ['a3', 'bought'],
      ['a4', 'owners'],
      ['a5', 'unscanned'],
    ]);
    expect(result.find((r) => r.matchKey === 'a4')?.owned).toBe(true);
    expect(result.find((r) => r.matchKey === 'a5')?.soldOn).toBe('mord');
    expect(result.find((r) => r.matchKey === 'a2')?.soldOn).toBeNull();
  });

  it('shows an unproven release the buyers own', async () => {
    await fan(10, [item('a1'), item('a7')]);
    await saveReleaseSupporters(db, 'a1', [10], 0);
    const result = await rows(
      catalog({ unproven: [release('a7', 999, 'other')], ambiguous: true }),
    );
    expect(result.map((r) => [r.matchKey, r.soldOn])).toEqual([['a7', 'other']]);
  });

  it("has no badge for the page's own seller", async () => {
    const result = await rows(
      catalog({ releases: [release('a5', LABEL_ACCOUNT, 'mord')] }),
      LABEL_ACCOUNT,
    );
    expect(result.map((r) => [r.matchKey, r.soldOn])).toEqual([['a5', null]]);
  });

  it('dates rows from the catalogue, else from the item, and places them on the page', async () => {
    await upsertReleasePageItem(db, {
      ...item('a6'),
      tags: [],
      compilation: false,
      releaseDate: 600,
    });
    const result = await rows(
      catalog({
        releases: [release('a5'), release('a6'), release('a7')],
        pageOrder: ['a6', 'a5'],
        dates: { a5: 500 },
      }),
    );
    const byKey = new Map(result.map((r) => [r.matchKey, [r.releasedAt, r.pageRank]]));
    expect(byKey.get('a5')).toEqual([500, 1]);
    expect(byKey.get('a6')).toEqual([600, 0]);
    expect(byKey.get('a7')).toEqual([null, null]);
  });

  it('orders unscanned rows newest first, undated last in page order (decisions §62)', async () => {
    const result = await rows(
      catalog({
        releases: [release('a8'), release('a5'), release('a6'), release('a7')],
        pageOrder: ['a8', 'a7'],
        dates: { a5: 100, a6: 900 },
      }),
    );
    expect(result.map((r) => r.matchKey)).toEqual(['a6', 'a5', 'a8', 'a7']);
  });
});
