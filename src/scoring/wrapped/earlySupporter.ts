// Slide 4: releases where you were among the first buyers Crater knows of. Only releases whose
// every owner Crater has read count (the D18 caveat), so "buyer #3" is a fact, not a guess.

import type { EarlyPick, EarlySupporterSlide } from '../../shared/wrapped';
import type { WrappedContext } from './context';
import { hidden, type Scored, type WrappedItem } from './types';

/** Up to this place among the buyers counts as early. */
export const EARLY_POSITION = 10;

export function earlyBuys({
  input,
  buys,
}: WrappedContext): { item: WrappedItem; position: number; ownersNow: number }[] {
  const early = [];
  for (const item of buys) {
    const others = input.otherBuyers.get(item.matchKey);
    const ownersNow = item.supporterCount;
    if (!others || ownersNow === null || others.length + 1 < ownersNow) continue;
    const position = 1 + others.filter((at) => at < item.addedAt).length;
    // Being first of very few isn't early support yet: others must have followed.
    if (position <= EARLY_POSITION && ownersNow > position)
      early.push({ item, position, ownersNow });
  }
  return early.sort((a, b) => a.position - b.position || b.ownersNow - a.ownersNow);
}

export function earlySupporter(context: WrappedContext): Scored<EarlySupporterSlide> {
  const early = earlyBuys(context);
  if (early.length === 0) return hidden('early-supporter', 'no-data');
  const picks: EarlyPick[] = early.slice(0, 3).map(({ item, position, ownersNow }) => ({
    release: context.credits.release(item),
    position,
    ownersNow,
  }));
  return {
    kind: 'early-supporter',
    picks,
    count: early.length,
    candidates: early.map(({ item }) => item),
  };
}
