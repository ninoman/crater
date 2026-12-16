import { describe, expect, it } from 'vitest';
import type { ItemKey } from '../bandcamp';
import { inRankOrder, isOutOfOrder, keepHeard, keepOrder } from './keptOrder';

const rows = (...keys: ItemKey[]) => keys.map((matchKey) => ({ matchKey }));
const keys = (list: { matchKey: ItemKey }[]) => list.map((row) => row.matchKey);

describe('keepOrder', () => {
  it('takes the ranking as it is when nothing is shown yet', () => {
    expect(keys(keepOrder([], rows('a1', 'a2')))).toEqual(['a1', 'a2']);
  });

  it('keeps shown rows in place, drops gone ones and puts new ones after them', () => {
    const next = keepOrder(rows('a1', 'a2', 'a3'), rows('a4', 'a3', 'a1'));
    expect(keys(next)).toEqual(['a1', 'a3', 'a4']);
  });

  it('takes the new versions of kept rows', () => {
    const fresh = { matchKey: 'a1' as const, heard: true };
    expect(keepOrder([{ matchKey: 'a1', heard: false }], [fresh])[0]).toBe(fresh);
  });
});

describe('inRankOrder and isOutOfOrder', () => {
  it('sorts by the ranking and drops unranked rows', () => {
    expect(keys(inRankOrder(rows('a9', 'a1', 'a2'), ['a2', 'a1']))).toEqual(['a2', 'a1']);
  });

  it('tells when the rows differ from the ranking', () => {
    expect(isOutOfOrder(rows('a1', 'a2'), ['a1', 'a2'])).toBe(false);
    expect(isOutOfOrder(rows('a1', 'a2'), ['a2', 'a1'])).toBe(true);
    expect(isOutOfOrder([], [])).toBe(false);
  });
});

describe('keepHeard', () => {
  const list = (...keys: ItemKey[]) =>
    keys.map((matchKey) => ({ matchKey, heard: matchKey.startsWith('t') }));
  // Track keys stand for rows marked heard, album keys for unheard ones.
  it.each([
    ['in the middle', list('a1', 't2', 'a3'), list('a1', 'a3'), ['a1', 't2', 'a3']],
    ['first', list('t1', 'a2'), list('a2'), ['t1', 'a2']],
    ['two in a row', list('a1', 't2', 't3', 'a4'), list('a1', 'a4'), ['a1', 't2', 't3', 'a4']],
    ['all of them', list('t1', 't2'), [], ['t1', 't2']],
    ['beside a new row', list('a1', 't2'), list('a1', 'a5'), ['a1', 't2', 'a5']],
    ['an unheard row that left', list('a1', 'a2'), list('a1'), ['a1']],
    ['nothing shown yet', [], list('a1'), ['a1']],
  ])('%s', (_name, shown, next, expected) => {
    expect(keys(keepHeard(shown, next))).toEqual(expected);
  });
});
