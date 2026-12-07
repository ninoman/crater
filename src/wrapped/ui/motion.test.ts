import { describe, expect, it } from 'vitest';
import { countUpAt, TEMPO } from './motion';

describe('countUpAt', () => {
  it('shows 0 until its delay, then counts up to the value and stays there', () => {
    expect(countUpAt(500, 399 * TEMPO, 400)).toBe(0);
    const middle = countUpAt(500, 400 * TEMPO + 1000, 400);
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(500);
    expect(countUpAt(500, 60_000, 400)).toBe(500);
  });
});
