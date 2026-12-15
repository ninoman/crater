// The Artist and Label tabs' ranking (decisions §60): releases this release's buyers own first,
// then the ones with known owners, then the unscanned. Pure; reuses Also bought's scoring as is.

import {
  type Basis,
  type CrateMateBoost,
  rankScored,
  scoreCoOwned,
  sortedIncludes,
  type SupporterList,
  coOwnerVotes,
} from './alsoBought';
import { discountCompilations } from './compilations';

export type CatalogTier = 'bought' | 'owners' | 'unscanned';

export interface CatalogCandidate {
  /** keyToNumber(matchKey). */
  id: number;
  /** supporters(i): Bandcamp's count, else the owners we've seen. */
  owners: number;
  /** Only worth showing when this release's buyers own it (an unproven search hit). */
  needsBuyers: boolean;
}

export interface RankedCatalogEntry {
  id: number;
  tier: CatalogTier;
  /** Buyers of this release owning it (tier 1). */
  co: number;
  crateMates: number;
  owners: number;
}

export interface CatalogScoring {
  supporters: readonly SupporterList[];
  basis: Basis;
  boosts: ReadonlyMap<number, CrateMateBoost>;
  compilations: ReadonlySet<number>;
}

/**
 * Candidates come in catalogue order (Bandcamp's, newest first), which tier 3 keeps: `/music`
 * has no release dates. No MIN_CO_OWNERS cut: one buyer is enough in a discography.
 */
export function rankCatalog(
  candidates: readonly CatalogCandidate[],
  { supporters, basis, boosts, compilations }: CatalogScoring,
): RankedCatalogEntry[] {
  const ids = candidates.map((c) => c.id);
  const votes = coOwnerVotes(ids, supporters);
  const byId = new Map(candidates.map((c) => [c.id, c]));

  const scored = discountCompilations(
    candidates.flatMap((c) => {
      const co = supporters.filter((s) => sortedIncludes(s.matchIds, c.id)).length;
      if (co === 0) return [];
      const voted = { id: c.id, co, votes: votes.get(c.id) ?? co };
      return [scoreCoOwned(voted, Math.max(c.owners, co), basis, boosts.get(c.id))];
    }),
    compilations,
  );
  const bought: RankedCatalogEntry[] = rankScored(scored, scored.length).map((s) => ({
    id: s.id,
    tier: 'bought',
    co: s.co,
    crateMates: s.crateMates,
    owners: byId.get(s.id)?.owners ?? s.co,
  }));

  const taken = new Set(bought.map((e) => e.id));
  const rest = candidates.filter((c) => !taken.has(c.id) && !c.needsBuyers);
  const entry = (c: CatalogCandidate, tier: CatalogTier): RankedCatalogEntry => ({
    id: c.id,
    tier,
    co: 0,
    crateMates: 0,
    owners: c.owners,
  });
  const owned = rest
    .filter((c) => c.owners > 0)
    // Stable, so equal counts keep catalogue order.
    .sort((a, b) => b.owners - a.owners)
    .map((c) => entry(c, 'owners'));
  const unscanned = rest.filter((c) => c.owners <= 0).map((c) => entry(c, 'unscanned'));
  return [...bought, ...owned, ...unscanned];
}
