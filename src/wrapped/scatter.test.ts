import { describe, expect, it } from 'vitest';
import { scatter } from './scatter';

/** A seeded generator, so the test is the same on every run. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const closest = (points: { x: number; y: number }[]) =>
  Math.min(
    ...points.flatMap((p, i) => points.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.y - q.y))),
  );

describe('scatter', () => {
  it('places n points inside the box', () => {
    const points = scatter(9, 66, 20, seeded(7));
    expect(points).toHaveLength(9);
    for (const p of points) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(66);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(20);
    }
  });

  it('keeps points further apart than plain random placement', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const random = seeded(seed);
      const plain = Array.from({ length: 9 }, () => ({ x: random() * 66, y: random() * 20 }));
      expect(closest(scatter(9, 66, 20, seeded(seed)))).toBeGreaterThan(closest(plain));
    }
  });

  it('never puts two of 9 covers almost on top of each other', () => {
    for (let seed = 1; seed <= 50; seed++)
      expect(closest(scatter(9, 66, 20, seeded(seed)))).toBeGreaterThan(5);
  });
});
