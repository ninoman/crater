import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fixtureText } from '../../../tests/fixtures';
import { keyToNumber, parseReleasePage, type CollectionItem } from '../../bandcamp';
import { CraterDb } from '../schema';
import {
  getCompilations,
  getItem,
  setItemReleaseDates,
  upsertCollectionItems,
  upsertReleasePageItem,
} from './items';

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

const comp = parseReleasePage(fixtureText('album-page-compilation.html')).item;

/** The comp as a collection page shows it, under an artist line that doesn't give it away. */
function seenInCollection(compilation: boolean): CollectionItem {
  return {
    ...comp,
    artist: 'Jazzman',
    purchaseKind: 'album',
    label: null,
    labelId: null,
    genreId: null,
    otherOwners: 77,
    addedAt: null,
    compilation,
  };
}

describe('compilation flag on items', () => {
  it('keeps a release page verdict when a collection page sees only the name', async () => {
    await upsertReleasePageItem(db, comp);
    await upsertCollectionItems(db, [seenInCollection(false)]);

    expect(await db.items.get(comp.itemKey)).toMatchObject({
      compilation: true,
      supporterCount: 78,
    });
  });

  it('lets a release page clear what a collection page set', async () => {
    await upsertCollectionItems(db, [seenInCollection(true)]);
    await upsertReleasePageItem(db, { ...comp, compilation: false });

    expect((await getItem(db, comp.itemKey))?.compilation).toBe(false);
  });

  it('answers which match ids are compilations', async () => {
    await upsertReleasePageItem(db, comp);
    await upsertCollectionItems(db, [{ ...seenInCollection(false), itemKey: 'a2' }]);

    const id = keyToNumber(comp.itemKey);
    expect(await getCompilations(db, [id, 2, 5])).toEqual(new Set([id]));
  });
});

describe('genre on items', () => {
  it('keeps a collection page genre through a release page read', async () => {
    await upsertCollectionItems(db, [{ ...seenInCollection(false), genreId: 23 }]);
    await upsertReleasePageItem(db, comp);
    expect((await getItem(db, comp.itemKey))?.genreId).toBe(23);
  });

  it('marks a release page read, and keeps the mark through a collection page', async () => {
    await upsertReleasePageItem(db, { ...comp, tags: [] });
    await upsertCollectionItems(db, [seenInCollection(false)]);
    expect((await getItem(db, comp.itemKey))?.tagsRead).toBe(true);
  });

  it('keeps a known genre when a page leaves it out', async () => {
    await upsertCollectionItems(db, [{ ...seenInCollection(false), genreId: 23 }]);
    await upsertCollectionItems(db, [seenInCollection(false)]);
    expect((await getItem(db, comp.itemKey))?.genreId).toBe(23);
  });
});

describe('release date on items (decisions §61)', () => {
  const DATE = Date.UTC(2021, 2, 26);

  it('keeps a known date when a release page or collection page has none', async () => {
    await upsertReleasePageItem(db, { ...comp, releaseDate: DATE });
    await upsertReleasePageItem(db, { ...comp, releaseDate: null });
    await upsertCollectionItems(db, [seenInCollection(false)]);
    expect((await getItem(db, comp.itemKey))?.releaseDate).toBe(DATE);
  });

  it('sets dates on known items only, and never clears one', async () => {
    await upsertReleasePageItem(db, { ...comp, releaseDate: null });
    await setItemReleaseDates(
      db,
      new Map([
        [comp.itemKey, DATE],
        ['a404', DATE],
      ]),
    );
    expect((await getItem(db, comp.itemKey))?.releaseDate).toBe(DATE);
    expect(await getItem(db, 'a404')).toBeUndefined();
    await setItemReleaseDates(db, new Map([[comp.itemKey, null]]));
    expect((await getItem(db, comp.itemKey))?.releaseDate).toBe(DATE);
  });
});
