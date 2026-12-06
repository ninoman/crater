// Your Purchases page (decisions §44): what each order line cost you, read from the endpoint the
// page itself pages with. Your own account only, signed in.

import type { FetchJson } from './collection';
import { BandcampApiError, ParserError } from './errors';
import { itemKey, parseBandcampDate } from './keys';
import { orderHistoryRequest } from './requests';
import { rawOrderHistoryResponse, type RawOrderHistoryItem } from './schemas';
import type { Purchase, PurchaseKind, PurchasesPage } from './types';
import { validate } from './validate';

const SOURCE = 'orderhistory';

function kindOf(raw: RawOrderHistoryItem): PurchaseKind {
  if (raw.merch_id != null) return 'merch';
  if (raw.sale_item_type === 'a') return 'album';
  if (raw.sale_item_type === 't') return 'track';
  if (raw.sale_item_type === 'g') return 'gift-card';
  return 'other';
}

export function toPurchase(raw: RawOrderHistoryItem): Purchase {
  const kind = kindOf(raw);
  const paidAt = parseBandcampDate(raw.payment_date);
  if (paidAt === null) throw new ParserError(SOURCE, `unreadable payment_date ${raw.payment_date}`);
  const release = (kind === 'album' || kind === 'track') && raw.item_id != null;
  return {
    saleItemId: raw.sale_item_id,
    itemKey: release ? itemKey(kind === 'album' ? 'a' : 't', raw.item_id as number) : null,
    kind,
    // unit_price is what was charged, tips included; base_price is null on older orders.
    paid: raw.unit_price * (raw.quantity ?? 1),
    currency: raw.currency,
    paidAt,
    sellerBandId: raw.selling_band_id ?? 0,
    sellerName: raw.seller_name ?? '',
    gift: raw.gift_recipient_id != null || !!raw.gift_recipient_email,
    preorder: raw.preorder ?? false,
    subscription: !!raw.subscription_title,
    refunded: raw.refund_amount ?? 0,
  };
}

/** A page of purchases, or the fresh crumb Bandcamp answers a stale or missing one with. */
export function parsePurchasesPage(json: unknown): PurchasesPage | { crumb: string } {
  const data = validate(rawOrderHistoryResponse, json, SOURCE);
  if ('crumb' in data) return { crumb: data.crumb };
  if ('error' in data) throw new BandcampApiError(SOURCE);
  return { purchases: data.items.map(toPurchase), nextToken: data.last_token };
}

/**
 * Your purchases, newest first, a page of ten at a time. Asks once without a crumb to be handed
 * one; a crumb that goes stale mid-way is swapped the same way.
 */
export async function* purchasePages(
  fetchJson: FetchJson,
  username: string,
): AsyncGenerator<PurchasesPage> {
  let crumb: string | null = null;
  let token: string | null = null;
  for (let retried = false; ; ) {
    const page = parsePurchasesPage(await fetchJson(orderHistoryRequest(username, token, crumb)));
    if ('crumb' in page) {
      if (retried) throw new ParserError(SOURCE, 'a fresh crumb was refused');
      crumb = page.crumb;
      retried = true;
      continue;
    }
    retried = false;
    if (page.purchases.length === 0) return;
    yield page;
    if (!page.nextToken) return;
    token = page.nextToken;
  }
}
