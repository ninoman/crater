import { describe, expect, it, vi } from 'vitest';
import { fixtureText } from '../../tests/fixtures';
import type { FetchJson } from './collection';
import { hideCollectionItem } from './collectionHide';
import { BandcampApiError } from './errors';
import { parseOwnerCrumb } from './ownerPost';
import type { FetchText } from './release';
import { SESSION_POST_REGEX, type BandcampRequest } from './requests';

const ME_PAGE = fixtureText('me-fan-page.html');
const LOGGED_OUT = fixtureText('fan-page.html');
const CRUMB = '|api/collectionowner/1/hide_unhide_item|1792483607|REDACTED';

function fetchers(page: string, ...answers: unknown[]) {
  const fetchJson = vi.fn<FetchJson>();
  for (const answer of answers) fetchJson.mockResolvedValueOnce(answer);
  return { fetchText: vi.fn<FetchText>(async () => page), fetchJson };
}

function body(fetchJson: ReturnType<typeof fetchers>['fetchJson'], call = 0) {
  const request = fetchJson.mock.calls[call]?.[0];
  if (!request) throw new Error(`no request ${call}`);
  return JSON.parse(request.init.body as string);
}

const HIDE = {
  username: 'randoom_taker',
  fanId: 7,
  itemKey: 't1238627118' as const,
  itemId: 99,
  hidden: true,
};

const ENDPOINT = 'api/collectionowner/1/hide_unhide_item';

describe('parseOwnerCrumb', () => {
  it('reads the hide crumb from your own fan page', () => {
    expect(parseOwnerCrumb(ME_PAGE, ENDPOINT)).toBe(CRUMB);
  });

  it('has none on a page fetched logged out', () => {
    expect(parseOwnerCrumb(LOGGED_OUT, ENDPOINT)).toBeNull();
  });
});

describe('hideCollectionItem', () => {
  it('posts JSON with the crumb inside, as Bandcamp’s Crumb.ajax does', async () => {
    const f = fetchers(ME_PAGE, { ok: true });

    expect(await hideCollectionItem(f, HIDE)).toEqual({ status: 'done' });

    const request = f.fetchJson.mock.calls[0]?.[0] as BandcampRequest;
    expect(request.url).toBe('https://bandcamp.com/api/collectionowner/1/hide_unhide_item');
    expect(new RegExp(SESSION_POST_REGEX).test(request.url)).toBe(true);
    expect(request.init).toMatchObject({
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    });
    expect(body(f.fetchJson)).toEqual({
      fan_id: 7,
      item_type: 'track',
      item_id: 99,
      action: 'hide',
      collection_index: null,
      crumb: CRUMB,
    });
  });

  it('unhides with the same post', async () => {
    const f = fetchers(ME_PAGE, { ok: true });
    expect(await hideCollectionItem(f, { ...HIDE, hidden: false })).toEqual({ status: 'done' });
    expect(body(f.fetchJson).action).toBe('unhide');
  });

  it('says album for an album', async () => {
    const f = fetchers(ME_PAGE, { ok: true });
    await hideCollectionItem(f, { ...HIDE, itemKey: 'a5' });
    expect(body(f.fetchJson).item_type).toBe('album');
  });

  it('retries with the crumb an expired one hands back, twice at most', async () => {
    const f = fetchers(ME_PAGE, { error: 'invalid_crumb', crumb: 'fresh' }, { ok: true });
    expect(await hideCollectionItem(f, HIDE)).toEqual({ status: 'done' });
    expect(body(f.fetchJson, 1).crumb).toBe('fresh');

    const expired = { error: 'invalid_crumb', crumb: 'again' };
    const g = fetchers(ME_PAGE, expired, expired, expired);
    await expect(hideCollectionItem(g, HIDE)).rejects.toThrow(BandcampApiError);
    expect(g.fetchJson).toHaveBeenCalledTimes(3);
  });

  it('throws on an answer without ok', async () => {
    await expect(hideCollectionItem(fetchers(ME_PAGE, { error: true }), HIDE)).rejects.toThrow(
      BandcampApiError,
    );
    await expect(hideCollectionItem(fetchers(ME_PAGE, {}), HIDE)).rejects.toThrow(BandcampApiError);
  });

  it('is signed-out when the page has no crumb', async () => {
    const f = fetchers(LOGGED_OUT);
    expect(await hideCollectionItem(f, HIDE)).toEqual({ status: 'signed-out' });
    expect(f.fetchJson).not.toHaveBeenCalled();
  });
});
