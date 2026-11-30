import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createThrottle } from './throttle';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createThrottle', () => {
  it('runs at once, then folds a burst into one run when the interval ends', async () => {
    const runs: [string, number][] = [];
    const t = createThrottle(20_000, async (key: string) => {
      runs.push([key, Date.now()]);
    });
    const start = Date.now();
    t.schedule('a');
    t.schedule('a');
    t.schedule('a');
    t.schedule('b');
    expect(runs).toEqual([
      ['a', start],
      ['b', start],
    ]);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(runs).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(runs).toEqual([
      ['a', start],
      ['b', start],
      ['a', start + 20_000],
    ]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(runs).toHaveLength(3);
  });
});
