import { describe, expect, it } from 'vitest';
import type { CatalogRow } from '../../shared/catalog';
import { sortCatalogRows } from './catalogOrder';

const row = (
  matchKey: `a${number}`,
  releasedAt: number | null,
  pageRank: number | null,
): CatalogRow => ({
  matchKey,
  title: matchKey,
  artist: 'A',
  label: null,
  url: `https://a.bandcamp.com/album/${matchKey}`,
  coverUrl: null,
  reason: { kind: 'unscanned' },
  soldOn: null,
  owned: false,
  heard: false,
  hide: { band: null, label: null },
  pageRank,
  releasedAt,
});

describe('sortCatalogRows', () => {
  const rows = [row('a1', 10, 2), row('a2', null, 0), row('a3', 30, null), row('a9', null, null)];

  it('keeps the ranking for Best match', () => {
    expect(sortCatalogRows(rows, 'best')).toBe(rows);
  });

  it('puts dated releases newest first, then undated in page order, then by id', () => {
    expect(sortCatalogRows(rows, 'latest').map((r) => r.matchKey)).toEqual([
      'a3',
      'a1',
      'a2',
      'a9',
    ]);
  });
});
