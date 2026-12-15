import { describe, expect, it } from 'vitest';
import type { SupporterList } from './alsoBought';
import { type CatalogCandidate, type CatalogScoring, rankCatalog } from './catalog';

const list = (...ids: number[]): SupporterList => ({
  matchIds: Float64Array.from(ids.sort((a, b) => a - b)),
  size: 50,
  weight: 1,
});

const candidate = (id: number, owners = 0, needsBuyers = false): CatalogCandidate => ({
  id,
  owners,
  needsBuyers,
});

const scoring = (overrides: Partial<CatalogScoring> = {}): CatalogScoring => ({
  supporters: [list(1, 2), list(1, 3), list(1, 99)],
  basis: { supporters: 3, population: 1000 },
  boosts: new Map(),
  compilations: new Set(),
  ...overrides,
});

describe('rankCatalog', () => {
  it('puts releases the buyers own first, then known owners, then unscanned in catalogue order', () => {
    const ranked = rankCatalog(
      [
        candidate(5),
        candidate(2, 40),
        candidate(6, 3),
        candidate(1, 30),
        candidate(7),
        candidate(4, 9),
      ],
      scoring(),
    );
    expect(ranked.map((e) => [e.id, e.tier])).toEqual([
      [1, 'bought'],
      [2, 'bought'],
      [4, 'owners'],
      [6, 'owners'],
      [5, 'unscanned'],
      [7, 'unscanned'],
    ]);
    expect(ranked[0]).toMatchObject({ co: 3, owners: 30 });
    expect(ranked[1]).toMatchObject({ co: 1 });
  });

  it('keeps one buyer as enough', () => {
    expect(rankCatalog([candidate(3)], scoring())[0]?.tier).toBe('bought');
  });

  it('halves compilations, so a comp with the same buyers ranks lower', () => {
    const supporters = [list(2, 3), list(2, 3)];
    const ranked = rankCatalog([candidate(2, 5), candidate(3, 5)], scoring({ supporters }));
    expect(ranked.map((e) => e.id)).toEqual([2, 3]);
    const flipped = rankCatalog(
      [candidate(2, 5), candidate(3, 5)],
      scoring({ supporters, compilations: new Set([2]) }),
    );
    expect(flipped.map((e) => e.id)).toEqual([3, 2]);
  });

  it('lifts what your crate mates own and counts them for the reason line', () => {
    const supporters = [list(2, 3), list(2, 3)];
    const boosts = new Map([[3, { share: 1, crateMates: 1 }]]);
    const ranked = rankCatalog([candidate(2, 5), candidate(3, 5)], scoring({ supporters, boosts }));
    expect(ranked[0]).toMatchObject({ id: 3, crateMates: 1 });
  });

  it('shows an unproven release only when the buyers own it', () => {
    const ranked = rankCatalog([candidate(2, 0, true), candidate(8, 20, true)], scoring());
    expect(ranked.map((e) => e.id)).toEqual([2]);
  });

  it('ranks nothing as bought without scanned buyers', () => {
    const ranked = rankCatalog([candidate(1, 3)], scoring({ supporters: [] }));
    expect(ranked).toEqual([{ id: 1, tier: 'owners', co: 0, crateMates: 0, owners: 3 }]);
  });
});
