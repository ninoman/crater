import { DAY_MS } from '../../shared/time';
// Calendar helpers for Wrapped, in the browser's local time ("this year" = local calendar year).

export function yearOf(ms: number): number {
  return new Date(ms).getFullYear();
}

/** 0-based month in local time. */
export function monthOf(ms: number): number {
  return new Date(ms).getMonth();
}

/** Monday-based week number since the epoch, in local time: consecutive weeks differ by 1. */
export function weekOf(ms: number): number {
  const date = new Date(ms);
  const localDays = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + 3 * DAY_MS) / DAY_MS,
  );
  // 1 January 1970 was a Thursday: shifting by 3 days starts weeks on Monday.
  return Math.floor(localDays / 7);
}

/** The longest run of consecutive weeks that hold at least one of `times`. */
export function longestWeekRun(times: readonly number[]): number {
  const weeks = [...new Set(times.map(weekOf))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  weeks.forEach((week, i) => {
    run = i > 0 && week === (weeks[i - 1] ?? 0) + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

const PACIFIC = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The YYYY-MM-DD date in Pacific time, the zone Bandcamp Fridays run in. */
export function pacificDate(ms: number): string {
  return PACIFIC.format(ms);
}
