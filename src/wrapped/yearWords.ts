// How the Wrapped page names its year: "this year" in December, the number once it's over (D73).

import { wrappedSeason } from '../shared/wrappedEntry';

export function yearWords(year: number, now = new Date()) {
  const over = wrappedSeason(now)?.final ?? false;
  return {
    over,
    /** As in "your year" or "your 2026". */
    name: over ? `${year}` : 'year',
    inYear: over ? `in ${year}` : 'this year',
    lastYear: over ? `in ${year - 1}` : 'last year',
  };
}
