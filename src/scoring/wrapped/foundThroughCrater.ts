// Slide 10: releases you previewed in Crater's player before buying or wishlisting them. A proxy
// for "found through Crater", so the copy says "previewed in Crater first".

import type { FoundThroughCraterSlide } from '../../shared/wrapped';
import { buysIn, type WrappedContext } from './context';
import { yearOf } from './dates';
import { hidden, type Scored, type WrappedItem } from './types';

export function foundThroughCrater({
  input,
  buys,
}: WrappedContext): Scored<FoundThroughCraterSlide> {
  const previewedAt = new Map<string, number>();
  for (const mark of input.heard)
    if (mark.source === 'preview') previewedAt.set(mark.matchKey, mark.heardAt);
  const first = (item: WrappedItem) =>
    (previewedAt.get(item.matchKey) ?? Number.POSITIVE_INFINITY) < item.addedAt;

  const bought = buys.filter(first);
  const wishlisted = buysIn(input.wishlist, input.year).filter(first);
  if (bought.length + wishlisted.length === 0) return hidden('found-through-crater', 'no-data');
  return {
    kind: 'found-through-crater',
    bought: bought.length,
    wishlisted: wishlisted.length,
    previewed: [...previewedAt.values()].filter((at) => yearOf(at) === input.year).length,
    candidates: [...bought].reverse(),
  };
}
