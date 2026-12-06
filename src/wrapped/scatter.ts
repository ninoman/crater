// Spreads n points over a box so none sit on top of each other, differently on each play.

export interface Point {
  x: number;
  y: number;
}

const CANDIDATES = 16;

/**
 * Mitchell's best candidate: each point is the one of a few random tries that lies farthest from
 * the points placed so far. It always finishes and keeps points apart without a fixed minimum
 * distance that a small box might not fit.
 */
export function scatter(n: number, width: number, height: number, random: () => number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < n; i++) {
    let best: Point = { x: random() * width, y: random() * height };
    let bestGap = -1;
    for (let c = 0; c < CANDIDATES && points.length > 0; c++) {
      const p = { x: random() * width, y: random() * height };
      const gap = Math.min(...points.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
      if (gap > bestGap) {
        best = p;
        bestGap = gap;
      }
    }
    points.push(best);
  }
  return points;
}
