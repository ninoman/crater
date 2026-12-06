// Slide 14: your wishlist this year, and the wish waiting longest. Bandcamp drops a wishlist row
// on purchase, so there's no wishlist-to-bought rate.

import type { WishlistSlide } from '../../shared/wrapped';
import { buysIn, type WrappedContext } from './context';
import { yearOf } from './dates';
import { hidden, type Scored } from './types';

export function wishlist({ input, credits }: WrappedContext): Scored<WishlistSlide> {
  if (input.wishlist.length === 0) return hidden('wishlist', 'no-data');
  const oldest = [...input.wishlist].sort((a, b) => a.addedAt - b.addedAt);
  const [longest] = oldest;
  const newFromFollows = new Set(
    input.followReleases
      .filter((release) => yearOf(release.releasedAt) === input.year)
      .map((release) => release.matchKey),
  );
  return {
    kind: 'wishlist',
    adds: buysIn(input.wishlist, input.year).length,
    longestWaiting: longest ? { release: credits.release(longest), since: longest.addedAt } : null,
    fromFollows: buysIn(input.wishlist, input.year).filter((item) =>
      newFromFollows.has(item.matchKey),
    ).length,
    // A nudge to finally hear it.
    candidates: oldest,
  };
}
