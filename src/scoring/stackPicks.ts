// Stacks (decisions §33): what the buyers of a set of releases have in common, ranked by how many
// of the releases agree. Pure: each release comes in already scored as Also bought scores it.

import { isConfident, MIN_CO_OWNERS, type Scored, sortedIncludes, voteWeight } from './alsoBought';
import { fade, TREND_LOOKBACK_MS } from './lately';

/** Each release keeps this many scored picks, not Also bought's 30, so agreement can show. */
export const STACK_RELEASE_LIMIT = 200;
/** Past this many releases, a pick needs a quarter of them to agree. */
export const SMALL_STACK = 10;
export const MIN_AGREEING_SHARE = 0.25;
/** A quick read covers 100 items up to the buyer's purchase + 90 days (§12). */
export const QUICK_READ_REACH_MS = 90 * 86_400_000;

/** One buyer of a stack release whose collection has been read. */
export interface StackBuyer {
  fanId: number;
  /** Their distinct collection match ids, sorted. */
  matchIds: Float64Array;
  /** Newest purchase time under each of `matchIds`, in the same order. 0 when unknown. */
  times: Float64Array;
  /** Their collection size, as far as we know it. */
  size: number;
  /** Whether their read covers the last year: see `readReachesYear`. */
  readsYear: boolean;
}

export interface StackRelease {
  /** keyToNumber(matchKey) of the release. */
  id: number;
  /** Its co-owned picks as Also bought scores them, best first, top STACK_RELEASE_LIMIT. */
  scored: readonly Scored[];
  /** Its read buyers. A release with none is left out of M. */
  buyers: readonly StackBuyer[];
}

export interface StackLeftOut {
  /** What you own, hid, or have in your cart, and wishlisted unless included (§33). */
  excluded: ReadonlySet<number>;
  /** Picks muted in this stack. */
  muted: ReadonlySet<number>;
}

export interface StackPick {
  id: number;
  /** How many of the M releases agree: "via N of M". */
  agreeing: number;
  /** agreeing / M. */
  share: number;
  /** Ids of the agreeing releases, in stack order: the row's source covers. */
  via: number[];
  /** Common ground: mean of the agreeing releases' scores, each over its release's top. Lately: Σ faded votes. */
  strength: number;
  /** Distinct buyers of the stack's releases who own it: "K buyers". */
  buyers: number;
}

export interface StackPicksResult {
  /** M: releases with read buyers. */
  releases: number;
  picks: StackPick[];
}

export interface LatelyResult extends StackPicksResult {
  /** Buyers whose read reaches the last year, of `totalBuyers`: "from 6 of 312 buyers". */
  countingBuyers: number;
  totalBuyers: number;
}

/**
 * Whether a buyer's read covers the last year. A full read does, and so does a quick read from
 * the top (`quickAnchorAt` null). An anchored quick read only reaches its anchor + 90 days.
 */
export function readReachesYear(
  read: 'full' | 'quick',
  quickAnchorAt: number | null,
  now: number,
): boolean {
  if (read === 'full' || quickAnchorAt === null) return true;
  return quickAnchorAt + QUICK_READ_REACH_MS >= now - TREND_LOOKBACK_MS;
}

/** The fewest agreeing releases a pick needs out of `m`. */
export function minAgreeing(m: number): number {
  return m > SMALL_STACK ? Math.ceil(m * MIN_AGREEING_SHARE) : 1;
}

/**
 * Common ground: a release agrees with a pick when the pick passes `isConfident` there, so staples
 * don't agree everywhere. Sorted by agreements, then by mean strength, each release's scores
 * divided by its own top score so a 5,000-buyer release and a 30-buyer one have an equal say.
 */
export function commonGround(
  releases: readonly StackRelease[],
  leftOut: StackLeftOut,
  limit: number,
): StackPicksResult {
  const counted = releases.filter((r) => r.buyers.length > 0);
  const dropped = droppedIds(releases, leftOut);
  const sums = new Map<number, { via: number[]; strength: number }>();
  for (const release of counted) {
    const top = release.scored[0]?.score ?? 0;
    if (top <= 0) continue;
    for (const pick of release.scored) {
      if (!isConfident(pick) || dropped.has(pick.id)) continue;
      const sum = sums.get(pick.id) ?? { via: [], strength: 0 };
      sum.via.push(release.id);
      sum.strength += pick.score / top;
      sums.set(pick.id, sum);
    }
  }
  const m = counted.length;
  const floor = minAgreeing(m);
  const ranked = [...sums]
    .filter(([, sum]) => sum.via.length >= floor)
    .map(([id, { via, strength }]) => ({
      id,
      via,
      agreeing: via.length,
      strength: strength / via.length,
    }))
    .sort(byAgreement)
    .slice(0, limit);
  const buyers = distinctBuyers(counted);
  return {
    releases: m,
    picks: ranked.map((p) => ({ ...p, share: p.agreeing / m, buyers: ownersOf(buyers, p.id) })),
  };
}

/**
 * Lately: the buyers' purchases of the last year, each vote faded as Fresh fades it (§11), from
 * buyers whose read reaches that year. A release agrees when at least MIN_CO_OWNERS of its
 * counting buyers bought the pick lately. Sorted as Common ground is.
 */
export function lately(
  releases: readonly StackRelease[],
  leftOut: StackLeftOut,
  now: number,
  halfLifeMs: number,
  limit: number,
): LatelyResult {
  const counted = releases.filter((r) => r.buyers.length > 0);
  const dropped = droppedIds(releases, leftOut);
  const since = now - TREND_LOOKBACK_MS;
  const all = distinctBuyers(counted);
  // Per pick: Σ faded votes, its lately buyers, and per release how many of them bought it.
  const picks = new Map<
    number,
    { strength: number; buyers: number; perRelease: Map<number, number> }
  >();
  for (const { buyer, releases: bought } of all.values()) {
    if (!buyer.readsYear) continue;
    const weight = voteWeight(buyer.size);
    buyer.matchIds.forEach((id, j) => {
      const time = buyer.times[j] ?? 0;
      if (time < since || dropped.has(id)) return;
      const entry = picks.get(id) ?? { strength: 0, buyers: 0, perRelease: new Map() };
      entry.strength += weight * fade(time, now, halfLifeMs);
      entry.buyers++;
      for (const r of bought) entry.perRelease.set(r, (entry.perRelease.get(r) ?? 0) + 1);
      picks.set(id, entry);
    });
  }
  const m = counted.length;
  const floor = minAgreeing(m);
  const ranked = [...picks]
    .filter(([, e]) => e.buyers >= MIN_CO_OWNERS)
    .map(([id, e]) => {
      const via = counted
        .map((r) => r.id)
        .filter((r) => (e.perRelease.get(r) ?? 0) >= MIN_CO_OWNERS);
      const agreeing = via.length;
      return {
        id,
        via,
        agreeing,
        strength: e.strength,
        buyers: e.buyers,
        share: m ? agreeing / m : 0,
      };
    })
    .filter((p) => p.agreeing >= floor)
    .sort(byAgreement)
    .slice(0, limit);
  let countingBuyers = 0;
  for (const { buyer } of all.values()) if (buyer.readsYear) countingBuyers++;
  return { releases: m, picks: ranked, countingBuyers, totalBuyers: all.size };
}

/** A release agreeing with fewer picks than this is marked "counts little" (§33). */
export const THIN_AGREEMENTS = 3;

/** Ids of the counted releases that agree with fewer than THIN_AGREEMENTS of the picks. */
export function thinReleases(result: StackPicksResult, releaseIds: readonly number[]): number[] {
  if (result.releases === 0) return [];
  const agreements = new Map<number, number>();
  for (const pick of result.picks) {
    for (const id of pick.via) agreements.set(id, (agreements.get(id) ?? 0) + 1);
  }
  return releaseIds.filter((id) => (agreements.get(id) ?? 0) < THIN_AGREEMENTS);
}

function droppedIds(releases: readonly StackRelease[], leftOut: StackLeftOut): Set<number> {
  return new Set([...leftOut.excluded, ...leftOut.muted, ...releases.map((r) => r.id)]);
}

function byAgreement(
  a: { agreeing: number; strength: number; id: number },
  b: { agreeing: number; strength: number; id: number },
): number {
  return b.agreeing - a.agreeing || b.strength - a.strength || a.id - b.id;
}

/** Buyers by fan id, with the stack releases each bought, so one crowd counts once. */
function distinctBuyers(
  releases: readonly StackRelease[],
): Map<number, { buyer: StackBuyer; releases: Set<number> }> {
  const byFan = new Map<number, { buyer: StackBuyer; releases: Set<number> }>();
  for (const release of releases) {
    for (const buyer of release.buyers) {
      const entry = byFan.get(buyer.fanId);
      if (entry) entry.releases.add(release.id);
      else byFan.set(buyer.fanId, { buyer, releases: new Set([release.id]) });
    }
  }
  return byFan;
}

function ownersOf(buyers: ReadonlyMap<number, { buyer: StackBuyer }>, id: number): number {
  let count = 0;
  for (const { buyer } of buyers.values()) if (sortedIncludes(buyer.matchIds, id)) count++;
  return count;
}
