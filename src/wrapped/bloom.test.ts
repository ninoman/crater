import { describe, expect, it } from 'vitest';
import { bloomOrder } from './bloom';

describe('bloomOrder', () => {
  it('starts in the middle of the grid and ends in the corners', () => {
    const rank = bloomOrder(12, 4);
    const order = Array.from({ length: 12 }, (_, i) => i).sort((a, b) => rank(a) - rank(b));
    // 4×3: the two middle tiles of the middle row first, the four corners last.
    expect(order.slice(0, 2)).toEqual([5, 6]);
    expect(order.slice(-4).sort((a, b) => a - b)).toEqual([0, 3, 8, 11]);
  });

  it('gives every tile its own place', () => {
    const rank = bloomOrder(7, 4);
    expect(new Set(Array.from({ length: 7 }, (_, i) => rank(i))).size).toBe(7);
  });
});
