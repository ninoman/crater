// Slide 4: releases where you were among the first buyers Crater knows of: in the first ten, or
// the first quarter of a bigger crowd. Places count only owners Crater has read (the D18 caveat),
// which for a track also takes in the release's buyers, so Bandcamp's own count can be lower.

import type { EarlyPick, EarlySupporterSlide } from '../../shared/wrapped';
import type { WrappedContext } from './context';
import { hidden, type Scored, type WrappedItem } from './types';

/** Up to this place among the buyers counts as early, */
export const EARLY_POSITION = 10;
/** or within this first share of a bigger release's owners. */
const EARLY_SHARE = 0.1;

export function earlyBuys({
  input,
  buys,
}: WrappedContext): { item: WrappedItem; position: number; ownersNow: number }[] {
  const early = [];
  for (const item of buys) {
    const others = input.otherBuyers.get(item.matchKey);
    if (!others) continue;
    const ownersNow = Math.max(item.supporterCount ?? 0, others.length + 1);
    const position = 1 + others.filter((at) => at < item.addedAt).length;
    const cutoff = Math.max(EARLY_POSITION, Math.ceil((others.length + 1) * EARLY_SHARE));
    // Being first of very few isn't early support yet: others must have followed.
    if (position <= cutoff && ownersNow > position) early.push({ item, position, ownersNow });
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
