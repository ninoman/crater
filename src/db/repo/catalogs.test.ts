import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CatalogRecord } from '../../shared/catalog';
import { CraterDb } from '../schema';
import {
  bandsTiedToArtist,
  forgetCatalogsReadBefore,
  getCatalogsReadAfter,
  putCatalog,
} from './catalogs';

let db: CraterDb;
beforeEach(() => {
  db = new CraterDb(`catalogs-${Math.random()}`);
});
afterEach(async () => {
  await db.delete();
});

const search = (source: string, readAt: number): CatalogRecord => ({
  source,
  readAt,
  kind: 'bands',
  hits: [],
});

describe('catalog cache', () => {
  it('returns the reads made after the cutoff, by source', async () => {
    await putCatalog(db, search('search:band:a', 100));
    await putCatalog(db, search('search:band:b', 50));
    const found = await getCatalogsReadAfter(db, ['search:band:a', 'search:band:b', 'band:1'], 50);
    expect([...found.keys()]).toEqual(['search:band:a']);
  });

  it('replaces a read of the same source', async () => {
    await putCatalog(db, search('search:band:a', 1));
    await putCatalog(db, search('search:band:a', 2));
    expect(await db.catalogs.count()).toBe(1);
  });

  it('forgets reads older than the cutoff', async () => {
    await putCatalog(db, search('old', 10));
    await putCatalog(db, search('new', 20));
    expect(await forgetCatalogsReadBefore(db, 20)).toBe(1);
    expect(await db.catalogs.toArray()).toEqual([search('new', 20)]);
  });
});

describe('bandsTiedToArtist', () => {
  it('ties an account we follow, or one selling a stored item by the artist', async () => {
    await db.following.put({
      kind: 'band',
      id: 1,
      name: 'Stasis',
      url: '',
      imageId: null,
      location: null,
      followedAt: 0,
      tagIds: [],
      unfollowed: false,
    });
    await db.following.put({
      kind: 'band',
      id: 4,
      name: 'Stasis',
      url: '',
      imageId: null,
      location: null,
      followedAt: 0,
      tagIds: [],
      unfollowed: true,
    });
    await db.items.bulkPut([
      { itemKey: 'a1', title: 'X', artist: ' STASIS', bandId: 2 },
      { itemKey: 'a2', title: 'Y', artist: 'Another Stasis', bandId: 3 },
      { itemKey: 'a3', title: 'Z', artist: 'Stasis', bandId: 4 },
    ]);
    expect(await bandsTiedToArtist(db, [1, 2, 3, 5], 'Stasis')).toEqual(new Set([1, 2]));
  });
});
