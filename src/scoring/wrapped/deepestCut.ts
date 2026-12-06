// Slide 3: your rarest buy of the year, by Bandcamp's owner count today (D18: no count, left out).

import type { DeepestCutSlide } from '../../shared/wrapped';
import { byRarity, type WrappedContext } from './context';
import { hidden, type Scored } from './types';

/** Owner counts under this make a buy "rare" for the share line. */
export const RARE_OWNERS = 50;

export function deepestCut({ buys, credits }: WrappedContext): Scored<DeepestCutSlide> {
  const counted = buys.filter((item) => item.supporterCount !== null).sort(byRarity);
  const [rarest] = counted;
  if (!rarest || rarest.supporterCount === null) return hidden('deepest-cut', 'no-data');
  return {
    kind: 'deepest-cut',
    release: credits.release(rarest),
    owners: rarest.supporterCount,
    rareShare: rareShare(counted),
    candidates: counted,
  };
}

export function rareShare(counted: readonly { supporterCount: number | null }[]): number {
  const withCount = counted.filter((item) => item.supporterCount !== null);
  if (withCount.length === 0) return 0;
  return (
    withCount.filter((item) => (item.supporterCount ?? 0) < RARE_OWNERS).length / withCount.length
  );
}
