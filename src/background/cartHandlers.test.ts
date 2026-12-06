import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureJson, fixtureText } from '../../tests/fixtures';
import { type FetchJson, type FetchText, parseReleasePage } from '../bandcamp';
import { CraterDb, listActionsSince, upsertCollectionItems } from '../db';
import { cartHandlers } from './cartHandlers';
import { cartKeys } from './cartStore';

// The Origin rule needs Chrome's declarativeNetRequest.
vi.mock('./sessionOrigin', () => ({ ensureSessionOrigin: async () => {} }));

const sender = {} as chrome.runtime.MessageSender;
const ALBUM = fixtureText('album-page.html');
const URL = 'https://floatingpoints.bandcamp.com/album/promises';
const album = parseReleasePage(ALBUM).item;

let db: CraterDb;
let createTab: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  const session = new Map<string, unknown>();
  createTab = vi.fn(async () => ({}));
  vi.stubGlobal('chrome', {
    tabs: { create: createTab },
    storage: {
      session: {
        get: async (key: string) => (session.has(key) ? { [key]: session.get(key) } : {}),
        set: async (items: Record<string, unknown>) => {
          for (const [key, value] of Object.entries(items)) session.set(key, value);
        },
      },
    },
  });
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

describe('cart handlers', () => {
  it('keeps the cart a page shows, so lists can leave it out', async () => {
    const h = cartHandlers(db, vi.fn<FetchJson>(), vi.fn<FetchText>());

    await h.cartSeen({ cart: { syncNum: 3, items: [{ lineId: 1, itemKey: 'a9' }] } }, sender);

    expect([...(await cartKeys())]).toEqual(['a9']);
    expect(await h.cartKeys({}, sender)).toEqual(['a9']);
  });

  it('keeps the cart as it stands after an add', async () => {
    const fetchJson = vi.fn<FetchJson>(async () => fixtureJson('cart_cb-add.json'));
    const h = cartHandlers(
      db,
      fetchJson,
      vi.fn<FetchText>(async () => ALBUM),
    );

    expect(
      await h.setInCart(
        { url: URL, itemKey: album.itemKey, inCart: true, source: 'for-you' },
        sender,
      ),
    ).toEqual({
      status: 'done',
    });
    expect([...(await cartKeys())]).toEqual([album.itemKey]);
    expect(await listActionsSince(db, 0)).toMatchObject([
      { itemKey: album.itemKey, source: 'for-you', action: 'cart' },
    ]);
  });

  it("opens the album behind the page for a track it doesn't sell alone", async () => {
    const trackUrl = 'https://spacelab.bandcamp.com/track/dusk';
    const fetchJson = vi.fn<FetchJson>();
    const h = cartHandlers(
      db,
      fetchJson,
      vi.fn<FetchText>(async () => fixtureText('track-page-album-only.html')),
    );
    const fromTab = { tab: { id: 5, index: 2 } } as chrome.runtime.MessageSender;

    expect(
      await h.setInCart(
        { url: trackUrl, itemKey: 't3968645973', inCart: true, source: 'for-you' },
        fromTab,
      ),
    ).toEqual({ status: 'albumOnly' });
    expect(createTab).toHaveBeenCalledWith({
      url: 'https://spacelab.bandcamp.com/album/dusk-illusions',
      active: false,
      openerTabId: 5,
      index: 3,
    });
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it('adds a custom-domain release from bandcamp.com, never fetching the domain', async () => {
    const custom = 'https://craigieknowes.com/album/sidewinder-ep';
    await upsertCollectionItems(db, [
      {
        itemKey: 'a450307620',
        albumKey: null,
        title: 'Sidewinder EP',
        artist: 'Per Hammar',
        bandId: 3695260806,
        url: custom,
        artId: null,
        purchaseKind: 'album',
        label: null,
        labelId: null,
        genreId: null,
        otherOwners: null,
        addedAt: 1,
        compilation: false,
      },
    ]);
    const answers = [
      fixtureJson('tralbum_details-custom-domain.json'),
      fixtureJson('cart_cb-add.json'),
    ];
    const fetchText = vi.fn<FetchText>();
    const h = cartHandlers(
      db,
      vi.fn<FetchJson>(async () => answers.shift()),
      fetchText,
    );

    expect(
      await h.setInCart(
        { url: custom, itemKey: 'a450307620', inCart: true, source: 'for-you' },
        sender,
      ),
    ).toEqual({ status: 'done' });
    expect(fetchText).not.toHaveBeenCalled();
    expect([...(await cartKeys())]).toEqual(['a450307620']);
  });

  it('opens a custom-domain release whose seller is unknown', async () => {
    const fetchJson = vi.fn<FetchJson>();
    const h = cartHandlers(db, fetchJson, vi.fn<FetchText>());
    const custom = 'https://craigieknowes.com/album/sidewinder-ep';

    expect(
      await h.setInCart({ url: custom, itemKey: 'a1', inCart: true, source: 'for-you' }, sender),
    ).toEqual({
      status: 'free',
      url: custom,
    });
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it('is empty before any page has shown the cart', async () => {
    expect((await cartKeys()).size).toBe(0);
  });
});
