// The order the outro's mosaic fills in (maintainer's pick, "Mosaic from the middle", 2026-12-06).

export const COLUMNS = 4;

/**
 * Each of n tiles' place in the bloom, in a grid of `columns`: the tiles nearest the grid's
 * middle come first, the corners last; ties keep reading order.
 */
export function bloomOrder(n: number, columns: number): (i: number) => number {
  const rows = Math.ceil(n / columns);
  const distance = (i: number) =>
    Math.hypot((i % columns) - (columns - 1) / 2, Math.floor(i / columns) - (rows - 1) / 2);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => distance(a) - distance(b));
  const rank = new Map(order.map((i, place) => [i, place]));
  return (i) => rank.get(i) ?? 0;
}
