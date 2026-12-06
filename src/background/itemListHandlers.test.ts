import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import type { CollectionItem, EntryCard, FetchJson, FetchText } from '../bandcamp';
import { fixtureText } from '../../tests/fixtures';
import {
  createTag,
  CraterDb,
  getCollectionOrder,
  getOwnerList,
  listActionsSince,
  ownedItemKeys,
  putCollectionOrder,
  putOwnerList,
  putOwnership,
  saveViewer,
  upsertCollectionItems,
} from '../db';
import { itemListHandlers, type ItemListHandlers } from './itemListHandlers';
import { ownershipRow } from '../../tests/ownership';

// The Origin rule needs Chrome's declarativeNetRequest.
vi.mock('./sessionOrigin', () => ({ ensureSessionOrigin: async () => {} }));

const sender = {} as chrome.runtime.MessageSender;
const ME = 5;

const CARD: EntryCard = {
  why: null,
  featuredTrack: { id: 1, title: 'One' },
  favoriteIsCustom: false,
  tracks: [
    { id: 1, title: 'One' },
    { id: 2, title: 'Two' },
  ],
  downloadUrl: null,
  isPrivate: false,
  gift: null,
};

const ITEM: CollectionItem = {
  itemKey: 'a1',
  albumKey: null,
  title: 'Promises',
  artist: 'Floating Points',
  bandId: 1,
  url: 'https://floatingpoints.bandcamp.com/album/promises',
  artId: 123,
  purchaseKind: 'album',
  label: null,
  labelId: null,
  genreId: null,
  otherOwners: null,
  addedAt: 1000,
  compilation: false,
};

let db: CraterDb;
let h: ItemListHandlers;
let fetchJson: Mock<FetchJson>;
let fetchText: Mock<FetchText>;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  fetchJson = vi.fn<FetchJson>();
  fetchText = vi.fn<FetchText>();
  h = itemListHandlers(db, async () => 30, fetchJson, fetchText);
  await upsertCollectionItems(db, [ITEM]);
  await putOwnership(db, ME, [ITEM], 'wishlist');
});

afterEach(async () => {
  await db.delete();
});

describe('reorderCollection', () => {
  const OWNED: CollectionItem[] = [
    { ...ITEM, itemKey: 'a10' },
    { ...ITEM, itemKey: 'a20' },
  ];

  beforeEach(async () => {
    await saveViewer(db, { fanId: ME, username: 'randoom_taker' });
    await upsertCollectionItems(db, OWNED);
    await putOwnership(db, ME, OWNED, 'collection');
  });

  it('isn’t possible before a sync has read the order', async () => {
    expect(await h.reorderCollection({ itemKeys: ['a20', 'a10'] }, sender)).toEqual({
      status: 'not-synced',
    });
  });

  it('saves every entry on Bandcamp, then here', async () => {
    await putCollectionOrder(db, ME, [
      { itemId: 10, itemKey: 'a10' },
      { itemId: 5, itemKey: null },
      { itemId: 20, itemKey: 'a20' },
      // Gone from your collection since the last full sync: not sent back.
      { itemId: 30, itemKey: 'a30' },
    ]);
    fetchText.mockResolvedValue(fixtureText('me-fan-page.html'));
    fetchJson.mockResolvedValue({ ok: true });

    expect(await h.reorderCollection({ itemKeys: ['a20', 'a10'] }, sender)).toEqual({
      status: 'done',
    });

    const body = new URLSearchParams(fetchJson.mock.calls[0]?.[0].init.body as string);
    expect(body.getAll('ids[]')).toEqual(['20', '5', '10']);
    expect((await getCollectionOrder(db, ME))?.map((entry) => entry.itemId)).toEqual([20, 5, 10]);
  });

  it('keeps the stored order when Bandcamp gave no session', async () => {
    const stored = [
      { itemId: 10, itemKey: 'a10' as const },
      { itemId: 20, itemKey: 'a20' as const },
    ];
    await putCollectionOrder(db, ME, stored);
    fetchText.mockResolvedValue(fixtureText('fan-page.html'));

    expect(await h.reorderCollection({ itemKeys: ['a20', 'a10'] }, sender)).toEqual({
      status: 'signed-out',
    });
    expect(await getCollectionOrder(db, ME)).toEqual(stored);
  });
});

describe('setCollectionHidden', () => {
  const OWNED: CollectionItem[] = [
    { ...ITEM, itemKey: 'a10' },
    { ...ITEM, itemKey: 't20' },
  ];

  beforeEach(async () => {
    await saveViewer(db, { fanId: ME, username: 'randoom_taker' });
    await upsertCollectionItems(db, OWNED);
    await putOwnership(db, ME, OWNED, 'collection');
    fetchText.mockResolvedValue(fixtureText('me-fan-page.html'));
  });

  const listed = async (source: 'collection' | 'hidden') =>
    (await h.listItems({ source }, sender)).map((item) => item.itemKey);

  it('hides the entry on Bandcamp by its stored id, then moves it to the hidden list', async () => {
    await putCollectionOrder(db, ME, [
      { itemId: 10, itemKey: 'a10' },
      { itemId: 77, itemKey: 't20' },
    ]);
    fetchJson.mockResolvedValue({ ok: true });

    expect(await h.setCollectionHidden({ itemKey: 't20', hidden: true }, sender)).toEqual({
      status: 'done',
    });

    expect(JSON.parse(fetchJson.mock.calls[0]?.[0].init.body as string)).toMatchObject({
      fan_id: ME,
      item_type: 'track',
      item_id: 77,
      action: 'hide',
    });
    expect(await listed('collection')).toEqual(['a10']);
    expect(await listed('hidden')).toEqual(['t20']);
    // Still yours: recommendations keep leaving it out (decisions §35).
    expect(await ownedItemKeys(db, ME, 'collection')).toContain('t20');
  });

  it('unhides back to the top of the collection', async () => {
    await putCollectionOrder(db, ME, [{ itemId: 10, itemKey: 'a10' }]);
    await putOwnerList(db, ME, 'hidden', [{ itemId: 77, itemKey: 't20' }]);
    fetchJson.mockResolvedValue({ ok: true });

    await h.setCollectionHidden({ itemKey: 't20', hidden: false }, sender);

    expect(JSON.parse(fetchJson.mock.calls[0]?.[0].init.body as string)).toMatchObject({
      item_id: 77,
      action: 'unhide',
    });
    expect(await listed('collection')).toEqual(['t20', 'a10']);
    expect(await listed('hidden')).toEqual([]);
  });

  it('falls back to the release id before a sync stored the order', async () => {
    fetchJson.mockResolvedValue({ ok: true });
    await h.setCollectionHidden({ itemKey: 'a10', hidden: true }, sender);
    expect(JSON.parse(fetchJson.mock.calls[0]?.[0].init.body as string).item_id).toBe(10);
  });

  it('keeps the release where it was when Bandcamp gave no session', async () => {
    fetchText.mockResolvedValue(fixtureText('fan-page.html'));

    expect(await h.setCollectionHidden({ itemKey: 'a10', hidden: true }, sender)).toEqual({
      status: 'signed-out',
    });
    expect((await listed('collection')).sort()).toEqual(['a10', 't20']);
  });
});

describe('gifts given', () => {
  it('lists the gifts you gave, in Bandcamp’s order, with who got them', async () => {
    await saveViewer(db, { fanId: ME, username: 'randoom_taker' });
    await upsertCollectionItems(db, [{ ...ITEM, itemKey: 'a30', title: 'Given' }]);
    const card = { ...CARD, gift: { id: 3, to: 'joao' } };
    await putOwnerList(db, ME, 'giftsGiven', [
      { itemId: 30, itemKey: 'a30', card, addedAt: 2000 },
      // A second gift of the same release shows once.
      { itemId: 30, itemKey: 'a30', card, addedAt: 1000 },
    ]);

    const gifts = await h.listItems({ source: 'giftsGiven' }, sender);

    expect(gifts.map((item) => [item.itemKey, item.addedAt, item.card?.gift?.to])).toEqual([
      ['a30', 2000, 'joao'],
    ]);
    // Not yours: it doesn't count as owned.
    expect(await ownedItemKeys(db, ME, 'collection')).not.toContain('a30');
  });
});

describe('editCollectionNote', () => {
  beforeEach(async () => {
    await saveViewer(db, { fanId: ME, username: 'randoom_taker' });
    fetchText.mockResolvedValue(fixtureText('me-fan-page.html'));
  });

  const note = { why: 'Late nights', favoriteTrackId: 2 };

  it('saves on Bandcamp, then on the stored card', async () => {
    await putCollectionOrder(db, ME, [{ itemId: 10, itemKey: 'a10', card: CARD }]);
    fetchJson.mockResolvedValue({ ok: true });

    expect(await h.editCollectionNote({ itemKey: 'a10', note }, sender)).toEqual({
      status: 'done',
    });

    expect(JSON.parse(fetchJson.mock.calls[0]?.[0].init.body as string)).toMatchObject({
      fan_id: ME,
      item_id: 10,
      item_type: 'a',
      why: 'Late nights',
      favtrack_item_id: 2,
    });
    const [entry] = (await getCollectionOrder(db, ME)) ?? [];
    expect(entry?.card).toMatchObject({
      why: 'Late nights',
      featuredTrack: { id: 2, title: 'Two' },
      favoriteIsCustom: true,
    });
  });

  it('saves a note on a hidden release too', async () => {
    await putOwnerList(db, ME, 'hidden', [{ itemId: 10, itemKey: 'a10', card: CARD }]);
    fetchJson.mockResolvedValue({ ok: true });

    await h.editCollectionNote({ itemKey: 'a10', note }, sender);

    expect((await getOwnerList(db, ME, 'hidden'))[0]?.card?.why).toBe('Late nights');
  });

  it('keeps the card when Bandcamp gave no session', async () => {
    await putCollectionOrder(db, ME, [{ itemId: 10, itemKey: 'a10', card: CARD }]);
    fetchText.mockResolvedValue(fixtureText('fan-page.html'));

    expect(await h.editCollectionNote({ itemKey: 'a10', note }, sender)).toEqual({
      status: 'signed-out',
    });
    expect((await getCollectionOrder(db, ME))?.[0]?.card).toEqual(CARD);
  });
});

describe('item list handlers', () => {
  it('answers nothing before Crater has seen you', async () => {
    expect(await h.listItems({ source: 'wishlist' }, sender)).toEqual([]);
    expect(await h.getItemTags({ itemKey: 'a1' }, sender)).toBeNull();
  });

  it('lists your wishlist with covers and tags, and tags items', async () => {
    await saveViewer(db, { fanId: ME, username: 'me' });
    const created = await createTag(db, 'dub');
    if (!created.ok) throw new Error(created.reason);

    expect(
      await h.assignItemTag({ tagId: created.tag.id, itemKeys: ['a1'], action: 'add' }, sender),
    ).toBe(1);

    const [row] = await h.listItems({ source: 'wishlist' }, sender);
    expect(row).toMatchObject({ itemKey: 'a1', title: 'Promises', addedAt: 1000 });
    expect(row?.coverUrl).toBe('https://f4.bcbits.com/img/a123_7.jpg');
    expect(row?.tagIds).toEqual([created.tag.id]);
    expect((await h.getItemTags({ itemKey: 'a1' }, sender))?.tagIds).toEqual([created.tag.id]);
  });

  it('records hearts and un-hearts made on a release page once it knows you', async () => {
    const release = { itemKey: 'a2' as const, albumKey: null };
    expect(await h.markWishlisted({ release }, sender)).toBe(false);

    await saveViewer(db, { fanId: ME, username: 'me' });
    expect(await h.markWishlisted({ release }, sender)).toBe(true);
    expect((await h.getItemTags({ itemKey: 'a2' }, sender))?.tagIds).toEqual([]);

    await h.markUnwishlisted({ itemKey: 'a2' }, sender);
    expect(await h.getItemTags({ itemKey: 'a2' }, sender)).toBeNull();
  });

  describe('hearts on a fan page card', () => {
    const card = {
      itemKey: 't5' as const,
      bandId: 7,
      title: 'Grainphase',
      artist: 'Claudio PRC',
      url: 'https://x.bandcamp.com/album/split',
      artId: 9,
    };

    it('answers false before it knows you', async () => {
      expect(await h.markCardWishlisted({ card }, sender)).toBe(false);
      expect(fetchJson).not.toHaveBeenCalled();
    });

    it('saves an unknown release, with its album from Bandcamp', async () => {
      await saveViewer(db, { fanId: ME, username: 'me' });
      fetchJson.mockResolvedValue({
        id: 5,
        type: 't',
        album_id: 6,
        bandcamp_url: 'https://x.bandcamp.com/track/grainphase',
      });

      expect(await h.markCardWishlisted({ card }, sender)).toBe(true);

      const row = (await h.listItems({ source: 'wishlist' }, sender)).find(
        (item) => item.itemKey === 't5',
      );
      expect(row).toMatchObject({
        title: 'Grainphase',
        url: 'https://x.bandcamp.com/track/grainphase',
      });
      expect((await ownershipRow(db, ME, 't5'))?.matchKey).toBe('a6');
    });

    it('saves it from the card alone when Bandcamp fails', async () => {
      await saveViewer(db, { fanId: ME, username: 'me' });
      fetchJson.mockRejectedValue(new Error('offline'));
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(await h.markCardWishlisted({ card }, sender)).toBe(true);

      expect((await h.getItemTags({ itemKey: 't5' }, sender))?.tagIds).toEqual([]);
      const row = (await h.listItems({ source: 'wishlist' }, sender)).find(
        (item) => item.itemKey === 't5',
      );
      expect(row?.url).toBe(card.url);
    });

    it('asks Bandcamp nothing about a release it knows', async () => {
      await saveViewer(db, { fanId: ME, username: 'me' });
      expect(await h.markCardWishlisted({ card: { ...card, itemKey: 'a1' } }, sender)).toBe(true);
      expect(fetchJson).not.toHaveBeenCalled();
    });
  });

  describe('hearts on recommendation rows', () => {
    const url = 'https://floatingpoints.bandcamp.com/album/promises';
    const release = { itemKey: 'a2' as const, albumKey: null };
    const signedIn = fixtureText('album-page.html').replace(
      /data-crumbs="[^"]*"/,
      'data-crumbs="{&quot;collect_item_cb&quot;:&quot;|collect_item_cb|1|X&quot;,&quot;uncollect_item_cb&quot;:&quot;|uncollect_item_cb|1|Y&quot;}"',
    );

    beforeEach(async () => {
      await saveViewer(db, { fanId: ME, username: 'me' });
      fetchText.mockResolvedValue(signedIn);
      fetchJson.mockResolvedValue({ ok: true });
    });

    it('records the wishlist change once Bandcamp makes it', async () => {
      expect(
        await h.setWishlisted({ url, release, wishlisted: true, source: 'also-bought' }, sender),
      ).toEqual({
        status: 'done',
      });
      expect((await h.getItemTags({ itemKey: 'a2' }, sender))?.tagIds).toEqual([]);

      await h.setWishlisted({ url, release, wishlisted: false, source: 'also-bought' }, sender);
      expect(await h.getItemTags({ itemKey: 'a2' }, sender)).toBeNull();
      expect(await listActionsSince(db, 0)).toMatchObject([
        { itemKey: 'a2', source: 'also-bought', action: 'wishlist' },
        { itemKey: 'a2', source: 'also-bought', action: 'unwishlist' },
      ]);
    });

    it('records nothing when Bandcamp has no session for you', async () => {
      fetchText.mockResolvedValue(fixtureText('album-page.html'));

      expect(
        await h.setWishlisted({ url, release, wishlisted: true, source: 'also-bought' }, sender),
      ).toEqual({
        status: 'signed-out',
      });
      expect(await h.getItemTags({ itemKey: 'a2' }, sender)).toBeNull();
    });

    describe('on a custom domain', () => {
      const custom = 'https://craigieknowes.com/album/sidewinder-ep';
      const crumb = (request: unknown) =>
        new URLSearchParams(String((request as { init: { body: string } }).init.body));

      it('posts with your fan page crumb and the stored seller, never fetching the domain', async () => {
        await upsertCollectionItems(db, [{ ...ITEM, itemKey: 'a3', bandId: 99, url: custom }]);
        fetchText.mockResolvedValue(fixtureText('me-fan-page.html'));

        expect(
          await h.setWishlisted(
            {
              url: custom,
              release: { itemKey: 'a3', albumKey: null },
              wishlisted: true,
              source: 'also-bought',
            },
            sender,
          ),
        ).toEqual({ status: 'done' });

        expect(fetchText.mock.calls.map(([request]) => request.url)).toEqual([
          'https://bandcamp.com/me',
        ]);
        expect(crumb(fetchJson.mock.calls[0]?.[0]).get('band_id')).toBe('99');
        expect((await h.getItemTags({ itemKey: 'a3' }, sender))?.tagIds).toEqual([]);
      });

      it('refuses, sending nothing, when the seller is unknown', async () => {
        expect(
          await h.setWishlisted(
            {
              url: custom,
              release: { itemKey: 'a3', albumKey: null },
              wishlisted: true,
              source: 'also-bought',
            },
            sender,
          ),
        ).toEqual({ status: 'unavailable' });
        expect(fetchText).not.toHaveBeenCalled();
        expect(fetchJson).not.toHaveBeenCalled();
      });
    });
  });
});
