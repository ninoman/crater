// Keeps a list's rows where they are across re-scores, so nothing jumps under the pointer. The
// latest ranking is applied only when asked for.

import type { ItemKey } from '../bandcamp';

type Keyed = { matchKey: ItemKey };

/** `next`'s rows: the ones already shown keep their places, new ones follow in rank order. */
export function keepOrder<R extends Keyed>(shown: readonly R[], next: readonly R[]): R[] {
  const place = new Map(shown.map((row, i) => [row.matchKey, i]));
  const kept = next.filter((row) => place.has(row.matchKey));
  kept.sort((a, b) => (place.get(a.matchKey) ?? 0) - (place.get(b.matchKey) ?? 0));
  return [...kept, ...next.filter((row) => !place.has(row.matchKey))];
}

/**
 * `next`, a *Hide heard* answer, with the rows that were marked heard while `shown` put back after
 * the row they followed (decisions §65). Hidden rows are taken out of `shown` first, so they go.
 */
export function keepHeard<R extends Keyed & { heard: boolean }>(
  shown: readonly R[],
  next: readonly R[],
): R[] {
  const rows = [...next];
  let at = 0;
  for (const row of shown) {
    const found = rows.findIndex((other) => other.matchKey === row.matchKey);
    if (found !== -1) at = found + 1;
    else if (row.heard) rows.splice(at++, 0, row);
  }
  return rows;
}

/** The rows `ranked` lists, best first. Rows it doesn't list were kept as heard, and go. */
export function inRankOrder<R extends Keyed>(rows: readonly R[], ranked: readonly ItemKey[]): R[] {
  const rank = new Map(ranked.map((key, i) => [key, i]));
  const at = (row: R) => rank.get(row.matchKey) ?? 0;
  return rows.filter((row) => rank.has(row.matchKey)).sort((a, b) => at(a) - at(b));
}

/** Whether the rows sit in a different order than `ranked` puts them. */
export function isOutOfOrder(rows: readonly Keyed[], ranked: readonly ItemKey[]): boolean {
  const sorted = inRankOrder(rows, ranked);
  return sorted.length !== rows.length || rows.some((row, i) => row !== sorted[i]);
}
