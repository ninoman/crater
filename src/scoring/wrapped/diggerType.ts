// Slide 15, the closer: an archetype from your own numbers. Fixed thresholds, and the type whose
// share clears its threshold by the most wins, so the card can say why.

import type { DiggerType } from '../../shared/wrapped';
import { type WrappedContext, ranked, tally } from './context';
import { rareShare } from './deepestCut';
import { earlyBuys } from './earlySupporter';
import { bandcampFriday } from './fridays';
import { topGenres } from './yourSound';

/** The share each type needs. Omnivore's is a spread: 1 minus the top genre's share. */
export const DIGGER_THRESHOLDS: Readonly<Record<Exclude<DiggerType, 'collector'>, number>> = {
  'deep-digger': 0.5,
  'label-loyalist': 0.25,
  'friday-hunter': 0.2,
  'early-bird': 0.1,
  omnivore: 0.7,
};
/** Omnivores also need this many genres. */
const OMNIVORE_GENRES = 5;

export interface DiggerResult {
  type: DiggerType;
  share: number;
  /** Which slide's track the closer plays again. */
  reprise: 'deepest-cut' | 'top-artists';
}

export function diggerType(context: WrappedContext): DiggerResult | null {
  const { buys } = context;
  if (buys.length === 0) return null;
  const labelCounts = tally(
    buys.flatMap((item): [number, number][] => (item.label ? [[item.label.id, item.addedAt]] : [])),
  );
  const genres = topGenres(buys);
  const shares: Record<keyof typeof DIGGER_THRESHOLDS, number> = {
    'deep-digger': rareShare(buys),
    'label-loyalist': (labelCounts.get(ranked(labelCounts)[0] ?? -1)?.count ?? 0) / buys.length,
    'friday-hunter':
      buys.filter((item) => bandcampFriday(item.addedAt) !== null).length / buys.length,
    'early-bird': earlyBuys(context).length / buys.length,
    omnivore: genres.length >= OMNIVORE_GENRES ? 1 - (genres[0]?.share ?? 1) : 0,
  };
  const [best] = (Object.keys(DIGGER_THRESHOLDS) as (keyof typeof DIGGER_THRESHOLDS)[])
    .map((type) => ({ type, share: shares[type], lead: shares[type] / DIGGER_THRESHOLDS[type] }))
    .filter(({ lead }) => lead >= 1)
    .sort((a, b) => b.lead - a.lead);
  const type: DiggerType = best?.type ?? 'collector';
  return {
    type,
    share: best?.share ?? 0,
    reprise: type === 'deep-digger' || type === 'early-bird' ? 'deepest-cut' : 'top-artists',
  };
}
