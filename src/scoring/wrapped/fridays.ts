// Slide 7: buys on Bandcamp Fridays, the days Bandcamp waives its share (midnight to midnight
// Pacific). Hidden when there were none (decisions §44).

import type { FridaysSlide } from '../../shared/wrapped';
import { countBuys, type WrappedContext } from './context';
import { pacificDate } from './dates';
import { hidden, type Scored } from './types';

/**
 * Bandcamp announces the dates each year; add the next year's here when it does. Sources:
 * get.bandcamp.help "Bandcamp Friday help" (2026), Bandcamp Daily and press (2025).
 */
export const BANDCAMP_FRIDAYS: Readonly<Record<number, readonly string[]>> = {
  2025: ['2025-03-07', '2025-05-02', '2025-08-01', '2025-09-05', '2025-10-03', '2025-12-05'],
  2026: [
    '2026-02-06',
    '2026-03-06',
    '2026-05-01',
    '2026-08-07',
    '2026-09-04',
    '2026-10-02',
    '2026-11-06',
    '2026-12-04',
  ],
};

const ALL_FRIDAYS = new Set(Object.values(BANDCAMP_FRIDAYS).flat());

/** The Bandcamp Friday a moment falls on, or null. */
export function bandcampFriday(ms: number): string | null {
  const date = pacificDate(ms);
  return ALL_FRIDAYS.has(date) ? date : null;
}

export function fridays({ input, buys }: WrappedContext): Scored<FridaysSlide> {
  const dates = BANDCAMP_FRIDAYS[input.year] ?? [];
  const onFriday = buys.filter((item) => bandcampFriday(item.addedAt) !== null);
  if (onFriday.length === 0) return hidden('fridays', 'no-data');

  const perDay = new Map<string, number>();
  for (const item of onFriday) {
    const date = bandcampFriday(item.addedAt) ?? '';
    perDay.set(date, (perDay.get(date) ?? 0) + 1);
  }
  const [date, count] = [...perDay].sort(([, a], [, b]) => b - a)[0] ?? ['', 0];
  return {
    kind: 'fridays',
    buys: countBuys(onFriday),
    fridaysUsed: perDay.size,
    fridays: dates.length,
    biggest: { date, buys: count },
    candidates: onFriday.filter((item) => bandcampFriday(item.addedAt) === date),
    // Every Friday buy, the biggest Friday's first.
    covers: [...onFriday].sort(
      (a, b) =>
        Number(bandcampFriday(b.addedAt) === date) - Number(bandcampFriday(a.addedAt) === date),
    ),
  };
}
