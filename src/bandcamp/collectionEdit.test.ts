import { describe, expect, it, vi } from 'vitest';
import { fixtureText } from '../../tests/fixtures';
import type { FetchJson } from './collection';
import { editCollectionItem } from './collectionEdit';
import type { FetchText } from './release';
import { SESSION_POST_REGEX } from './requests';

const ME_PAGE = fixtureText('me-fan-page.html');

function fetchers(page: string, answer: unknown) {
  return {
    fetchText: vi.fn<FetchText>(async () => page),
    fetchJson: vi.fn<FetchJson>(async () => answer),
  };
}

const EDIT = {
  username: 'randoom_taker',
  fanId: 7,
  itemKey: 'a5' as const,
  itemId: 55,
  why: 'Late nights',
  favoriteTrackId: 9,
};

describe('editCollectionItem', () => {
  it('posts the note and favourite track with the edit crumb inside', async () => {
    const f = fetchers(ME_PAGE, { ok: true });

    expect(await editCollectionItem(f, EDIT)).toEqual({ status: 'done' });

    const request = f.fetchJson.mock.calls[0]?.[0];
    expect(request?.url).toBe('https://bandcamp.com/api/collectionowner/1/edit_collection_item');
    expect(new RegExp(SESSION_POST_REGEX).test(request?.url ?? '')).toBe(true);
    expect(JSON.parse(request?.init.body as string)).toEqual({
      fan_id: 7,
      item_id: 55,
      item_type: 'a',
      why: 'Late nights',
      favtrack_item_id: 9,
      crumb: expect.stringContaining('|api/collectionowner/1/edit_collection_item|'),
    });
  });

  it('leaves the favourite track out when you keep Bandcamp’s', async () => {
    const f = fetchers(ME_PAGE, { ok: true });
    await editCollectionItem(f, { ...EDIT, favoriteTrackId: null });
    expect(JSON.parse(f.fetchJson.mock.calls[0]?.[0].init.body as string)).not.toHaveProperty(
      'favtrack_item_id',
    );
  });

  it('says signed out when the page has no crumb', async () => {
    const f = fetchers(fixtureText('fan-page.html'), { ok: true });
    expect(await editCollectionItem(f, EDIT)).toEqual({ status: 'signed-out' });
    expect(f.fetchJson).not.toHaveBeenCalled();
  });
});

describe('SESSION_POST_REGEX', () => {
  // Naming each owner endpoint overflowed Chrome's 2KB compiled-regex limit, which drops the
  // whole rule (decisions §34). Keep it one pattern.
  it('covers every owner endpoint with one pattern, and nothing outside bandcamp.com', () => {
    const regex = new RegExp(SESSION_POST_REGEX);
    expect(regex.test('https://bandcamp.com/api/collectionowner/1/hide_unhide_item')).toBe(true);
    expect(regex.test('https://bandcamp.com/collection_reorder_cb')).toBe(true);
    expect(regex.test('https://bandcamp.com/api/fancollection/1/collection_items')).toBe(false);
    expect(regex.test('https://evil.com/api/collectionowner/1/hide_unhide_item')).toBe(false);
    expect(SESSION_POST_REGEX).not.toContain('edit_collection_item');
  });
});
