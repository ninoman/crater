import { describe, expect, it } from 'vitest';
import { QUICK_READ_REACH_MS } from '../../scoring/stackPicks';
import { toStackBuyer } from './stackPicks';

const NOW = 1_800_000_000_000;
const YEAR = 365 * 86_400_000;
const base = { fanId: 1, matchIds: new Float64Array(), times: new Float64Array(), size: 5 };

describe('toStackBuyer', () => {
  it('counts full reads, unanchored quick reads and quick reads anchored within the year', () => {
    const reads = (read: 'full' | 'quick', boughtAt: number | null) =>
      toStackBuyer({ ...base, read, boughtAt }, NOW).readsYear;
    expect(reads('full', NOW - 5 * YEAR)).toBe(true);
    expect(reads('quick', null)).toBe(true);
    expect(reads('quick', NOW - YEAR)).toBe(true);
    expect(reads('quick', NOW - YEAR - QUICK_READ_REACH_MS - 1)).toBe(false);
  });
});
