// Slide 2: what you spent and about how much reached the artists and labels, from your Purchases
// page (research wrapped-content §1a). Bandcamp's published 82 % on normal days, about 95 % on
// Bandcamp Fridays; always shown as "about".

import type { ItemKey } from '../../bandcamp';
import type { BackedSlide, Money } from '../../shared/wrapped';
import type { WrappedContext } from './context';
import { yearOf } from './dates';
import { BACKED_COVERS, coversOf } from './covers';
import { bandcampFriday } from './fridays';
import { hidden, type Scored, type WrappedPurchase } from './types';

export const REACHED_SHARE = 0.82;
export const FRIDAY_REACHED_SHARE = 0.95;

const round = (amount: number) => Math.round(amount * 100) / 100;

export function reachedShare(paidAt: number): number {
  return bandcampFriday(paidAt) === null ? REACHED_SHARE : FRIDAY_REACHED_SHARE;
}

/** This year's purchases in one currency: what the money figures on every slide share. */
export interface MoneyView {
  currency: string;
  /** Net of refunds, in `currency`; purchases whose currency has no rate are left out. */
  purchases: (WrappedPurchase & { net: number; reached: number })[];
  /** About what reached the seller per release, in `currency`. */
  reachedByItem: Map<ItemKey, number>;
}

/** Null when there are no purchases this year. */
export function moneyView({ input }: WrappedContext): MoneyView | null {
  const year = input.purchases.filter(
    (p) => yearOf(p.paidAt) === input.year && p.paid - p.refunded > 0,
  );
  if (year.length === 0) return null;
  const uses = new Map<string, number>();
  for (const p of year) uses.set(p.currency, (uses.get(p.currency) ?? 0) + 1);
  const currency = [...uses].sort(([, a], [, b]) => b - a)[0]?.[0] ?? '';
  const target = input.rates[currency];

  const purchases = [];
  const reachedByItem = new Map<ItemKey, number>();
  for (const p of year) {
    const rate = p.currency === currency ? 1 : (input.rates[p.currency] ?? 0) / (target ?? 0);
    if (!Number.isFinite(rate) || rate <= 0) continue;
    const net = (p.paid - p.refunded) * rate;
    const reached = p.kind === 'gift-card' ? 0 : net * reachedShare(p.paidAt);
    purchases.push({ ...p, net, reached });
    if (p.itemKey) reachedByItem.set(p.itemKey, (reachedByItem.get(p.itemKey) ?? 0) + reached);
  }
  return { currency, purchases, reachedByItem };
}

export function backed(context: WrappedContext): Scored<BackedSlide> {
  const view = moneyView(context);
  const releases = view?.purchases.filter((p) => p.kind !== 'gift-card') ?? [];
  if (!view || releases.length === 0) return hidden('backed', 'no-data');
  const { input, buys, credits } = context;
  const money = (amount: number): Money => ({ amount: round(amount), currency: view.currency });
  const sum = (list: readonly { net: number }[]) => list.reduce((total, p) => total + p.net, 0);

  const byCurrency = new Map<string, { spent: number; reached: number }>();
  for (const p of input.purchases) {
    if (yearOf(p.paidAt) !== input.year || p.kind === 'gift-card') continue;
    const net = p.paid - p.refunded;
    if (net <= 0) continue;
    const entry = byCurrency.get(p.currency) ?? { spent: 0, reached: 0 };
    entry.spent += net;
    entry.reached += net * reachedShare(p.paidAt);
    byCurrency.set(p.currency, entry);
  }

  const sellers = new Map<
    number,
    { name: string; releases: number; tracks: number; reached: number }
  >();
  for (const p of releases) {
    const seller = sellers.get(p.sellerBandId) ?? {
      name: p.sellerName,
      releases: 0,
      tracks: 0,
      reached: 0,
    };
    if (p.itemKey?.startsWith('t')) seller.tracks += 1;
    else seller.releases += 1;
    seller.reached += p.reached;
    sellers.set(p.sellerBandId, seller);
  }
  const [topId, top] = [...sellers].sort(([, a], [, b]) => b.reached - a.reached)[0] ?? [];

  const artistKeys = new Set<string>();
  const labelled = new Set<string>();
  const labels = new Set<number>();
  for (const item of buys) {
    for (const { key } of credits.artistsOf(item)) {
      artistKeys.add(key);
      if (item.label || item.sellerIsLabel) labelled.add(key);
    }
    if (item.label) labels.add(item.label.id);
  }

  const fridaySpent = sum(releases.filter((p) => bandcampFriday(p.paidAt) !== null));
  const gifts = sum(view.purchases.filter((p) => p.kind === 'gift-card'));
  const byItem = new Map(buys.map((item) => [item.itemKey, item]));
  return {
    kind: 'backed',
    spent: money(sum(releases)),
    reached: money(releases.reduce((total, p) => total + p.reached, 0)),
    byCurrency: [...byCurrency].map(([currency, { spent, reached }]) => ({
      spent: { amount: round(spent), currency },
      reached: { amount: round(reached), currency },
    })),
    giftCards: gifts > 0 ? money(gifts) : null,
    fridays: fridaySpent > 0 ? money(fridaySpent) : null,
    artistsBacked: artistKeys.size,
    labelsBacked: labels.size,
    mostBacked: {
      name: top?.name ?? '',
      bandId: topId ?? null,
      releases: top?.releases ?? 0,
      tracks: top?.tracks ?? 0,
      reached: money(top?.reached ?? 0),
      covers: coversOf(
        credits,
        releases
          .filter((p) => p.sellerBandId === topId)
          .sort((a, b) => b.paidAt - a.paidAt)
          .flatMap((p) => (p.itemKey ? (byItem.get(p.itemKey) ?? []) : [])),
        BACKED_COVERS,
      ),
    },
    selfReleased: [...artistKeys].filter((key) => !labelled.has(key)).length,
    candidates: [...releases]
      .sort((a, b) => b.net - a.net)
      .flatMap((p) => (p.itemKey ? (byItem.get(p.itemKey) ?? []) : [])),
  };
}
