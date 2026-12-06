// Slide 1: what you bought this year, what was new to you, and last year beside it.

import type { YearInRecordsSlide } from '../../shared/wrapped';
import { buysIn, countBuys, type WrappedContext } from './context';
import { yearOf } from './dates';
import { hidden, type Scored } from './types';

export function yearInRecords({
  input,
  credits,
  buys,
}: WrappedContext): Scored<YearInRecordsSlide> {
  const [firstBuy] = buys;
  if (!firstBuy) return hidden('year-in-records', 'no-data');

  // Artists and labels whose first buy ever falls in this year.
  const firstYear = new Map<string, number>();
  const note = (key: string, at: number) =>
    firstYear.set(key, Math.min(firstYear.get(key) ?? Number.POSITIVE_INFINITY, yearOf(at)));
  for (const item of input.buys) {
    for (const { key } of credits.artistsOf(item)) note(`artist ${key}`, item.addedAt);
    if (item.label) note(`label ${item.label.id}`, item.addedAt);
  }
  const isNew = (prefix: string) =>
    [...firstYear].filter(([key, year]) => key.startsWith(prefix) && year === input.year).length;

  const lastYear = buysIn(input.buys, input.year - 1);
  return {
    kind: 'year-in-records',
    buys: countBuys(buys),
    newArtists: isNew('artist '),
    newLabels: isNew('label '),
    wishlistAdds: buysIn(input.wishlist, input.year).length,
    lastYear: lastYear.length > 0 ? countBuys(lastYear) : null,
    firstBuy: credits.release(firstBuy),
    candidates: buys,
  };
}
