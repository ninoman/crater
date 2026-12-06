// What every slide scorer reads: the input, with this year's buys picked out once.

import { buildCredits, type Credits } from './credits';
import { yearOf } from './dates';
import type { WrappedInput, WrappedItem } from './types';

export interface WrappedContext {
  input: WrappedInput;
  credits: Credits;
  /** This year's buys, oldest first. */
  buys: WrappedItem[];
}

export function wrappedContext(input: WrappedInput): WrappedContext {
  return {
    input,
    credits: buildCredits(input.buys, input.follows),
    buys: buysIn(input.buys, input.year),
  };
}

export function buysIn(items: readonly WrappedItem[], year: number): WrappedItem[] {
  return items
    .filter((item) => yearOf(item.addedAt) === year)
    .sort((a, b) => a.addedAt - b.addedAt);
}

export const isTrack = (item: WrappedItem) => item.itemKey.startsWith('t');

/** Rarest first (lowest owner count); releases without a count go last. */
export function byRarity(a: WrappedItem, b: WrappedItem): number {
  return (
    (a.supporterCount ?? Number.POSITIVE_INFINITY) - (b.supporterCount ?? Number.POSITIVE_INFINITY)
  );
}

export function countBuys(items: readonly WrappedItem[]) {
  const tracks = items.filter(isTrack).length;
  return { albums: items.length - tracks, tracks };
}

/** Counts per key, keeping each key's newest time for ties. */
export function tally<K>(
  entries: Iterable<[K, number]>,
): Map<K, { count: number; latest: number }> {
  const counts = new Map<K, { count: number; latest: number }>();
  for (const [key, at] of entries) {
    const entry = counts.get(key) ?? { count: 0, latest: 0 };
    counts.set(key, { count: entry.count + 1, latest: Math.max(entry.latest, at) });
  }
  return counts;
}

/** Most first, ties to the most recent. */
export function ranked<K>(counts: Map<K, { count: number; latest: number }>): K[] {
  return [...counts]
    .sort(([, a], [, b]) => b.count - a.count || b.latest - a.latest)
    .map(([key]) => key);
}
