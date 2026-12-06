import { describe, expect, it } from 'vitest';
import { fixtureJson } from '../../tests/fixtures';
import { BandcampApiError, ParserError } from './errors';
import { parsePurchasesPage, purchasePages } from './purchases';
import type { BandcampRequest } from './requests';
import type { PurchasesPage } from './types';

const page = parsePurchasesPage(fixtureJson('orderhistory-get_items.json')) as PurchasesPage;

describe('parsePurchasesPage', () => {
  it('reads what each line cost, with its release, seller and date', () => {
    expect(page.purchases).toHaveLength(6);
    expect(page.purchases[0]).toEqual({
      saleItemId: 413286344,
      itemKey: 'a706419011',
      kind: 'album',
      paid: 9,
      currency: 'EUR',
      paidAt: Date.UTC(2026, 11, 4, 9, 8, 5),
      sellerBandId: 585229414,
      sellerName: 'non-temporal',
      gift: false,
      preorder: true,
      subscription: false,
      refunded: 0,
    });
    expect(page.nextToken).toBe('1664258545:213869303');
  });

  it('counts a name-your-price tip in what was paid', () => {
    expect(page.purchases[2]).toMatchObject({ itemKey: 't2632169940', kind: 'track', paid: 0.5 });
  });

  it('keeps gift cards and gifts apart from your own releases', () => {
    const [, , , giftCard, gift] = page.purchases;
    expect(giftCard).toMatchObject({ kind: 'gift-card', itemKey: null, paid: 50, gift: false });
    expect(gift).toMatchObject({ kind: 'album', itemKey: 'a276109858', gift: true });
  });

  it('reads an old order that has no base price', () => {
    expect(page.purchases[5]).toMatchObject({ kind: 'track', paid: 2, currency: 'AUD' });
  });

  it('keeps no payer, card, address or email field', () => {
    const fields = Object.keys(page.purchases[0] ?? {});
    expect(fields.filter((field) => /payer|card|email|address|sig|download/.test(field))).toEqual(
      [],
    );
  });

  it('ends with an empty page', () => {
    expect(parsePurchasesPage(fixtureJson('orderhistory-get_items-end.json'))).toEqual({
      purchases: [],
      nextToken: null,
    });
  });

  it('hands back the fresh crumb a stale one is answered with', () => {
    expect(parsePurchasesPage(fixtureJson('orderhistory-get_items-invalid-crumb.json'))).toEqual({
      crumb: '|api/orderhistory/1/get_items|1796567391|CRUMB=',
    });
  });

  it('rejects an error and an unknown shape', () => {
    expect(() => parsePurchasesPage({ error: true })).toThrow(BandcampApiError);
    expect(() => parsePurchasesPage({ items: [{}], last_token: null })).toThrow(ParserError);
  });
});

describe('purchasePages', () => {
  it('asks for a crumb, then pages by last token until a page comes back empty', async () => {
    const answers = [
      fixtureJson('orderhistory-get_items-invalid-crumb.json'),
      fixtureJson('orderhistory-get_items.json'),
      fixtureJson('orderhistory-get_items-end.json'),
    ];
    const bodies: unknown[] = [];
    const fetchJson = async (request: BandcampRequest) => {
      bodies.push(JSON.parse(String(request.init.body)));
      return answers.shift();
    };

    const pages = [];
    for await (const p of purchasePages(fetchJson, 'fan')) pages.push(p);

    expect(pages).toHaveLength(1);
    expect(bodies).toEqual([
      { username: 'fan', platform: 'other' },
      {
        username: 'fan',
        platform: 'other',
        crumb: '|api/orderhistory/1/get_items|1796567391|CRUMB=',
      },
      {
        username: 'fan',
        last_token: '1664258545:213869303',
        platform: 'other',
        crumb: '|api/orderhistory/1/get_items|1796567391|CRUMB=',
      },
    ]);
  });

  it('gives up when a fresh crumb is refused too', async () => {
    const fetchJson = async () => fixtureJson('orderhistory-get_items-invalid-crumb.json');
    await expect(purchasePages(fetchJson, 'fan').next()).rejects.toThrow(ParserError);
  });
});
