import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureJson, fixtureText } from '../../tests/fixtures';
import {
  type ItemKey,
  parseApiRelease,
  parseReleasePage,
  parseReleasePreview,
  type Supporter,
} from '../bandcamp';
import { addSupporterOwnership, CraterDb, getItem, upsertReleasePageItem } from '../db';
import { BlockedHostError } from './http';
import type { PreviewStartTrack } from '../shared/settings';
import { getCardPreview, getReleasePreview } from './preview';

const URL_ON_DOMAIN = 'https://craigieknowes.com/album/sidewinder-ep';
const response = () => fixtureJson('tralbum_details-custom-domain.json');
const COMP_URL = 'https://label.bandcamp.com/album/comp';
const compPage = () => fixtureText('album-page-compilation.html');

function supporter(fanId: number): Supporter {
  return {
    fanId,
    username: `fan${fanId}`,
    name: `Fan ${fanId}`,
    imageId: null,
    token: `1:${fanId}`,
    purchasedAt: null,
    isReviewer: false,
  };
}

async function boughtTrack(index: number, fanIds: number[]) {
  const { tracks, matchKey } = parseReleasePreview(compPage());
  const itemKey = tracks[index]?.itemKey as ItemKey;
  await addSupporterOwnership(db, { itemKey, albumKey: matchKey }, fanIds.map(supporter));
}

function compPreview(startTrack?: PreviewStartTrack) {
  return getReleasePreview(
    db,
    { fetchJson: vi.fn(), fetchText: async () => compPage() },
    COMP_URL,
    startTrack,
  );
}

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

describe('getReleasePreview', () => {
  it('reads a stored custom-domain release from the API, never the domain', async () => {
    await upsertReleasePageItem(db, parseApiRelease(response()).item);
    const fetchText = vi.fn();

    const preview = await getReleasePreview(
      db,
      { fetchJson: async () => response(), fetchText },
      URL_ON_DOMAIN,
    );

    expect(preview.tracks).toHaveLength(4);
    expect(fetchText).not.toHaveBeenCalled();
  });

  it('gives up without a request on a custom domain it knows nothing of', async () => {
    const fetchJson = vi.fn();
    const fetchText = vi.fn();

    await expect(getReleasePreview(db, { fetchJson, fetchText }, URL_ON_DOMAIN)).rejects.toThrow(
      BlockedHostError,
    );
    expect(fetchJson).not.toHaveBeenCalled();
    expect(fetchText).not.toHaveBeenCalled();
  });

  it('starts at the track the most fans bought on its own', async () => {
    await boughtTrack(1, [1]);
    await boughtTrack(3, [2, 3]);

    expect((await compPreview()).startIndex).toBe(3);
  });

  it('starts on the first track when asked, whatever fans bought (decisions §63)', async () => {
    await boughtTrack(3, [2, 3]);

    expect((await compPreview('first')).startIndex).toBe(0);
    expect((await compPreview('most-bought')).startIndex).toBe(3);
  });

  it('starts at the featured track when nobody bought one on its own', async () => {
    expect((await compPreview()).startIndex).toBe(parseReleasePreview(compPage()).startIndex);
  });

  it("keeps the page's release date on a stored, undated item (decisions §62)", async () => {
    const { item } = parseReleasePage(compPage());
    expect(item.releaseDate).not.toBeNull();
    await upsertReleasePageItem(db, { ...item, releaseDate: null });
    await compPreview();
    expect((await getItem(db, item.itemKey))?.releaseDate).toBe(item.releaseDate);
  });

  it('still plays when the release date cannot be saved, such as on a full disk', async () => {
    const { item } = parseReleasePage(compPage());
    await upsertReleasePageItem(db, { ...item, releaseDate: null });
    vi.spyOn(db.items, 'bulkPut').mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect((await compPreview()).tracks.length).toBeGreaterThan(0);
    expect(console.warn).toHaveBeenCalledWith(
      'crater: could not save a release date',
      expect.anything(),
    );
  });

  it("keeps the API's release date on a custom-domain item", async () => {
    const { item } = parseApiRelease(response());
    await upsertReleasePageItem(db, { ...item, releaseDate: null });
    await getReleasePreview(
      db,
      { fetchJson: async () => response(), fetchText: vi.fn() },
      URL_ON_DOMAIN,
    );
    expect((await getItem(db, item.itemKey))?.releaseDate).toBe(1778198400000);
  });
});

describe('getCardPreview', () => {
  const { tracks, matchKey } = parseReleasePreview(compPage());
  const album = matchKey as ItemKey;
  const trackKey = tracks[2]?.itemKey as ItemKey;
  const cardPreview = (itemKey: ItemKey, startTrack: ItemKey | null) =>
    getCardPreview(db, { fetchJson: vi.fn(), fetchText: async () => compPage() }, COMP_URL, {
      itemKey,
      bandId: 1,
      startTrack,
    });

  it("starts an album at the card's track, whatever fans bought", async () => {
    await boughtTrack(3, [2, 3]);
    const preview = await cardPreview(album, trackKey);
    expect(preview.tracks).toHaveLength(tracks.length);
    expect(preview.startIndex).toBe(2);
  });

  it('starts an album at its first track when the card names none of its tracks', async () => {
    expect((await cardPreview(album, 't1')).startIndex).toBe(0);
  });

  it('plays only the track of a track card, though it links to the album', async () => {
    const preview = await cardPreview(trackKey, trackKey);
    expect(preview.tracks.map((track) => track.itemKey)).toEqual([trackKey]);
    expect(preview.startIndex).toBe(0);
  });

  it('reads a custom domain we have never seen through the API', async () => {
    const { item } = parseApiRelease(response());
    const fetchText = vi.fn();
    const preview = await getCardPreview(
      db,
      { fetchJson: async () => response(), fetchText },
      URL_ON_DOMAIN,
      { itemKey: item.itemKey, bandId: item.bandId, startTrack: null },
    );
    expect(preview.tracks).toHaveLength(4);
    expect(fetchText).not.toHaveBeenCalled();
  });
});
