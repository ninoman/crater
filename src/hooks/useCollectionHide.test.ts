import { describe, expect, it } from 'vitest';
import type { ListedItem } from '../shared/itemList';
import { withMoves } from './useCollectionHide';

const item = (n: number): ListedItem => ({
  itemKey: `a${n}`,
  title: `Title ${n}`,
  artist: 'Artist',
  label: null,
  url: 'https://artist.bandcamp.com/album/x',
  coverUrl: null,
  addedAt: null,
  tagIds: [],
  crateMateOwners: 0,
  otherOwners: null,
  card: null,
});

describe('withMoves', () => {
  const collection = [item(1), item(2)];
  const hidden = [item(3)];

  it('takes a hidden release off the collection and puts it on top of the hidden list', () => {
    const moves = new Map([['a2' as const, { item: item(2), hidden: true }]]);

    expect(withMoves(collection, moves, false).map((i) => i.itemKey)).toEqual(['a1']);
    expect(withMoves(hidden, moves, true).map((i) => i.itemKey)).toEqual(['a2', 'a3']);
  });

  it('shows the release once after the refetch has it too', () => {
    const moves = new Map([['a3' as const, { item: item(3), hidden: true }]]);
    expect(withMoves(hidden, moves, true).map((i) => i.itemKey)).toEqual(['a3']);
  });

  it('keeps the same list when no move touches it', () => {
    const moves = new Map([['a9' as const, { item: item(9), hidden: false }]]);
    expect(withMoves(hidden, moves, true)).toBe(hidden);
    expect(withMoves(collection, new Map(), false)).toBe(collection);
  });
});
