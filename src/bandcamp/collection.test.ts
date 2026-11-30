import { describe, expect, it } from 'vitest';
import { fixtureJson } from '../../tests/fixtures';
import { collectionPages, parseCollectionPage, toCollectionItem } from './collection';
import type { BandcampRequest } from './requests';
import { BandcampApiError, ParserError } from './errors';
import type { RawCollectionItem } from './schemas';

const rawTrack: RawCollectionItem = {
  item_type: 'track',
  tralbum_id: 111,
  tralbum_type: 't',
  album_id: 222,
  item_title: 'Tiles',
  band_id: 9,
  band_name: 'Artist',
  also_collected_count: 4,
  item_art_id: 5,
  item_url: 'https://artist.bandcamp.com/track/tiles',
  purchased: '19 Oct 2026 17:18:45 GMT',
  added: null,
};

describe('parseCollectionPage', () => {
  it('parses a collection page and its next token', () => {
    const page = parseCollectionPage(fixtureJson('collection_items-p1.json'));

    expect(page.items).toHaveLength(40);
    expect(page.moreAvailable).toBe(true);
    // The last item's token. The response's own last_token (1782206456:…) points at item 20.
    expect(page.nextToken).toBe('1773195462:2701887816:a::');
    for (const item of page.items) {
      expect(item.itemKey).toMatch(/^[at]\d+$/);
      expect(item.addedAt).toEqual(expect.any(Number));
    }
  });

  it('reads the label when the release is on one', () => {
    const [denali, castrovalva] = parseCollectionPage(
      fixtureJson('collection_items-p1.json'),
    ).items;

    expect(denali).toMatchObject({ artist: 'Denali', label: 'Jade Tree', labelId: 1638814209 });
    expect(castrovalva).toMatchObject({ label: null, labelId: null });
  });

  it('continues with the second page', () => {
    const page = parseCollectionPage(fixtureJson('collection_items-p2.json'));

    expect(page.items).toHaveLength(40);
    expect(page.nextToken).toBe('1756342375:1256372863:a::');
  });

  it('parses a wishlist, using the added date', () => {
    const page = parseCollectionPage(fixtureJson('wishlist_items.json'), 'wishlist_items');

    expect(page.items).toHaveLength(9);
    expect(page.moreAvailable).toBe(false);
    expect(page.items[0]?.addedAt).toBe(Date.parse('21 May 2026 16:58:19 GMT'));
  });

  it('skips subscriptions and keeps paging past them', () => {
    const page = parseCollectionPage(fixtureJson('collection_items-subscription.json'));

    expect(page.items.map((item) => item.itemKey)).toEqual(['a792094440', 'a2828211009']);
    // The subscription is last; its token still pages on.
    expect(page.nextToken).toBe('1788634572:5741628:s::');
  });

  it('keeps every entry in Bandcamp’s order, subscriptions included', () => {
    const page = parseCollectionPage(fixtureJson('collection_items-subscription.json'));

    expect(page.order.map(({ itemId, itemKey }) => ({ itemId, itemKey }))).toEqual([
      { itemId: 792094440, itemKey: 'a792094440' },
      { itemId: 2828211009, itemKey: 'a2828211009' },
      { itemId: 5741628, itemKey: null },
    ]);
  });

  it('leaves out entries you hid, but still pages past them', () => {
    const json = fixtureJson('collection_items-subscription.json') as {
      items: Record<string, unknown>[];
    };
    const [first, ...rest] = json.items;
    const page = parseCollectionPage({ ...json, items: [...rest, { ...first, hidden: 1 }] });

    expect(page.items.map((item) => item.itemKey)).toEqual(['a2828211009']);
    expect(page.order.map((entry) => entry.itemId)).toEqual([2828211009, 5741628]);
    expect(page.nextToken).toBe(first?.token);
  });

  it('reads your card parts: note, featured track, tracks and download link', () => {
    const json = fixtureJson('collection_items-subscription.json') as {
      items: Record<string, unknown>[];
    };
    const [first] = json.items;
    const id = first?.tralbum_id as number;
    const page = parseCollectionPage({
      ...json,
      items: [
        {
          ...first,
          why: 'Late nights',
          featured_track: 2,
          featured_track_title: 'Stale title',
          featured_track_is_custom: true,
          sale_item_type: 'p',
          sale_item_id: 42,
        },
      ],
      redownload_urls: { p42: 'https://bandcamp.com/download?x' },
      tracklists: { [`a${id}`]: [{ id: 1, title: 'One' }, { id: 2, title: 'Two' }, {}] },
    });

    expect(page.order[0]?.card).toEqual({
      why: 'Late nights',
      featuredTrack: { id: 2, title: 'Two' },
      favoriteIsCustom: true,
      tracks: [
        { id: 1, title: 'One' },
        { id: 2, title: 'Two' },
      ],
      downloadUrl: 'https://bandcamp.com/download?x',
      isPrivate: false,
      gift: null,
    });
  });

  it('reads a gift you gave and pages on its token as a gift’s', () => {
    const json = fixtureJson('collection_items-subscription.json') as {
      items: Record<string, unknown>[];
    };
    const [first] = json.items;
    const page = parseCollectionPage(
      { ...json, items: [{ ...first, gift_id: 9, gift_recipient_name: 'joao' }] },
      'gifts_given_items',
    );

    expect(page.order[0]?.card?.gift).toEqual({ id: 9, to: 'joao' });
    expect(page.nextIsGift).toBe(true);
  });

  it('keeps hidden entries in the hidden list itself', () => {
    const json = fixtureJson('collection_items-subscription.json') as {
      items: Record<string, unknown>[];
    };
    const [first] = json.items;
    const page = parseCollectionPage({ ...json, items: [{ ...first, hidden: 1 }] }, 'hidden_items');

    expect(page.items.map((item) => item.itemKey)).toEqual(['a792094440']);
  });

  it('returns an empty page for an unknown fan', () => {
    const page = parseCollectionPage(fixtureJson('collection_items-unknown-fan.json'));

    expect(page).toEqual({
      items: [],
      order: [],
      moreAvailable: false,
      nextToken: null,
      nextIsGift: false,
    });
  });

  it('throws BandcampApiError for a bad token or a hidden wishlist', () => {
    expect(() => parseCollectionPage(fixtureJson('collection_items-bad-token.json'))).toThrow(
      BandcampApiError,
    );
    expect(() => parseCollectionPage(fixtureJson('wishlist_items-hidden.json'))).toThrow(
      BandcampApiError,
    );
  });

  it('throws ParserError when the shape changes', () => {
    expect(() => parseCollectionPage({ items: 'nope' })).toThrow(ParserError);
  });
});

describe('toCollectionItem', () => {
  it('links a track to its album', () => {
    expect(toCollectionItem(rawTrack)).toMatchObject({ itemKey: 't111', albumKey: 'a222' });
  });

  it('keeps a standalone single as its own item', () => {
    expect(toCollectionItem({ ...rawTrack, album_id: null })?.albumKey).toBeNull();
  });

  it('skips item kinds it does not track', () => {
    expect(toCollectionItem({ ...rawTrack, item_type: 'subscription' })).toBeNull();
  });
});

describe('collectionPages', () => {
  function fakeFetch(responses: Record<string, unknown>) {
    const tokens: string[] = [];
    const fetchJson = async (request: BandcampRequest) => {
      const body = JSON.parse(request.init.body as string) as { older_than_token: string };
      tokens.push(body.older_than_token);
      return responses[body.older_than_token];
    };
    return { fetchJson, tokens };
  }

  it('follows the last item token from page to page', async () => {
    const { fetchJson, tokens } = fakeFetch({
      start: fixtureJson('collection_items-p1.json'),
      '1773195462:2701887816:a::': fixtureJson('collection_items-p2.json'),
    });
    const pages = collectionPages(fetchJson, 'collection', 1138719, 40, 'start');

    expect((await pages.next()).value?.items).toHaveLength(40);
    expect((await pages.next()).value?.items).toHaveLength(40);
    expect(tokens).toEqual(['start', '1773195462:2701887816:a::']);
  });

  it('stops when no more pages are available', async () => {
    const { fetchJson, tokens } = fakeFetch({ start: fixtureJson('wishlist_items.json') });
    const pages = [];
    for await (const page of collectionPages(fetchJson, 'wishlist', 1138719, 40, 'start')) {
      pages.push(page);
    }

    expect(pages).toHaveLength(1);
    expect(tokens).toEqual(['start']);
  });

  it('stops when the API repeats a token', async () => {
    const { fetchJson, tokens } = fakeFetch({
      '1773195462:2701887816:a::': fixtureJson('collection_items-p1.json'),
    });
    const pages = [];
    for await (const page of collectionPages(
      fetchJson,
      'collection',
      1,
      40,
      '1773195462:2701887816:a::',
    )) {
      pages.push(page);
    }

    expect(pages).toHaveLength(1);
    expect(tokens).toHaveLength(1);
  });

  it('surfaces API errors', async () => {
    const { fetchJson } = fakeFetch({ start: fixtureJson('wishlist_items-hidden.json') });

    await expect(collectionPages(fetchJson, 'wishlist', 1, 40, 'start').next()).rejects.toThrow(
      BandcampApiError,
    );
  });
});
