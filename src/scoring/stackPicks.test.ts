import { describe, expect, it } from 'vitest';
import type { Scored } from './alsoBought';
import {
  commonGround,
  lately,
  minAgreeing,
  QUICK_READ_REACH_MS,
  readReachesYear,
  type StackBuyer,
  type StackRelease,
  thinReleases,
} from './stackPicks';

const DAY = 86_400_000;
const NOW = 2_000 * DAY;
const HALF_LIFE = 180 * DAY;
const NONE = { excluded: new Set<number>(), muted: new Set<number>() };

function pick(id: number, score: number, lift = 3): Scored {
  return { id, co: 3, votes: 3, owners: 5, lift, crateMates: 0, score };
}

function buyer(fanId: number, owned: [id: number, at: number][], readsYear = true): StackBuyer {
  const sorted = [...owned].sort((a, b) => a[0] - b[0]);
  return {
    fanId,
    matchIds: Float64Array.from(sorted.map(([id]) => id)),
    times: Float64Array.from(sorted.map(([, at]) => at)),
    size: 50,
    readsYear,
  };
}

function release(
  id: number,
  scored: Scored[],
  buyers: StackBuyer[] = [buyer(id * 1000, [])],
): StackRelease {
  return { id, scored, buyers };
}

// Releases A, B, C are 1–3; picks X, Y, Z and the staple W are 110–113.
const X = 110;
const Y = 111;
const Z = 112;
const W = 113;

describe('commonGround', () => {
  it('ranks a pick all 3 releases agree on above a stronger one only 2 agree on (§32)', () => {
    const releases = [
      release(1, [pick(Z, 10), pick(X, 5), pick(W, 4, 1.5)]),
      release(2, [pick(Z, 10), pick(X, 5), pick(W, 4, 1.5)]),
      release(3, [pick(Y, 10), pick(X, 5), pick(W, 4, 1.5)]),
    ];
    const { releases: m, picks } = commonGround(releases, NONE, 30);
    expect(m).toBe(3);
    expect(picks.map((p) => [p.id, p.agreeing])).toEqual([
      [X, 3],
      [Z, 2],
      [Y, 1],
    ]);
    // The first draft, mean strength × agreeing / M, would put Z (1 × 2/3) above X (0.5 × 3/3).
    expect(picks[0]?.strength).toBeCloseTo(0.5);
    expect(picks[1]?.strength).toBeCloseTo(1);
    expect(picks[0]?.share).toBe(1);
  });

  it("scales each release by its own top, so a big release doesn't outweigh a small one", () => {
    const releases = [
      release(1, [pick(X, 1000), pick(Y, 100)]),
      release(2, [pick(Y, 2), pick(X, 1)]),
    ];
    const { picks } = commonGround(releases, NONE, 30);
    // X: (1 + 0.5) / 2, Y: (0.1 + 1) / 2.
    expect(picks.map((p) => [p.id, p.strength])).toEqual([
      [X, 0.75],
      [Y, 0.55],
    ]);
  });

  it("drops the stack's own releases, exclusions and mutes, and leaves out releases with no buyers", () => {
    const releases = [
      release(1, [pick(2, 10), pick(X, 8), pick(Y, 6), pick(Z, 4)]),
      release(2, [pick(1, 10), pick(X, 8)]),
      release(4, [pick(W, 10)], []),
    ];
    const { releases: m, picks } = commonGround(
      releases,
      { excluded: new Set([Y]), muted: new Set([Z]) },
      30,
    );
    expect(m).toBe(2);
    expect(picks.map((p) => p.id)).toEqual([X]);
  });

  it('counts distinct buyers, so one fan behind several releases counts once', () => {
    const both = buyer(100, [[X, 0]]);
    const releases = [
      release(1, [pick(X, 1)], [both, buyer(101, [[X, 0]])]),
      release(2, [pick(X, 1)], [both, buyer(102, [])]),
    ];
    expect(commonGround(releases, NONE, 30).picks[0]?.buyers).toBe(2);
  });

  it('over 10 releases, needs a quarter of them to agree', () => {
    const releases = Array.from({ length: 12 }, (_, i) =>
      release(i + 1, i < 3 ? [pick(X, 1), pick(Y, 1)] : i < 5 ? [pick(Z, 1)] : [pick(W, 1)]),
    );
    const { picks } = commonGround(releases, NONE, 30);
    expect(minAgreeing(12)).toBe(3);
    expect(minAgreeing(10)).toBe(1);
    expect(picks.map((p) => [p.id, p.share])).toEqual([
      [W, 7 / 12],
      [X, 0.25],
      [Y, 0.25],
    ]);
  });
});

describe('lately', () => {
  const recent = NOW - 10 * DAY;
  const old = NOW - 400 * DAY;

  it('ranks last-year purchases of buyers whose read reaches the year, and says how many count', () => {
    const releases = [
      release(
        1,
        [],
        [
          buyer(100, [
            [X, recent],
            [Y, recent],
            [Z, old],
          ]),
          buyer(101, [
            [X, recent],
            [Y, NOW - 200 * DAY],
            [Z, old],
          ]),
          // Their read stops before the year: nothing of theirs counts.
          buyer(102, [[W, recent]], false),
          buyer(103, [[W, recent]], false),
        ],
      ),
      release(
        2,
        [],
        [
          buyer(100, [
            [X, recent],
            [Y, recent],
            [Z, old],
          ]),
          buyer(104, [
            [X, recent],
            [2, recent],
          ]),
          buyer(105, [
            [X, recent],
            [2, recent],
          ]),
        ],
      ),
    ];
    const result = lately(releases, NONE, NOW, HALF_LIFE, 30);
    expect(result.releases).toBe(2);
    expect(result.countingBuyers).toBe(4);
    expect(result.totalBuyers).toBe(6);
    // X: bought lately by 2+ counting buyers of both releases. Y: of release 1 only. Z is old,
    // W's buyers don't count, and 2 is a stack release.
    expect(result.picks.map((p) => [p.id, p.agreeing, p.buyers])).toEqual([
      [X, 2, 4],
      [Y, 1, 2],
    ]);
    expect(result.picks[0]?.share).toBe(1);
  });

  it('fades older purchases', () => {
    const releases = [
      release(
        1,
        [],
        [
          buyer(100, [
            [X, recent],
            [Y, NOW - 300 * DAY],
          ]),
          buyer(101, [
            [X, recent],
            [Y, NOW - 300 * DAY],
          ]),
        ],
      ),
    ];
    const [x, y] = lately(releases, NONE, NOW, HALF_LIFE, 30).picks;
    expect(x?.id).toBe(X);
    expect(y && x && y.strength < x.strength / 2).toBe(true);
  });
});

describe('readReachesYear', () => {
  it('full reads and top reads do; an anchored quick read only within its reach', () => {
    const yearAgo = NOW - 365 * DAY;
    expect(readReachesYear('full', null, NOW)).toBe(true);
    expect(readReachesYear('quick', null, NOW)).toBe(true);
    expect(readReachesYear('quick', yearAgo - QUICK_READ_REACH_MS, NOW)).toBe(true);
    expect(readReachesYear('quick', yearAgo - QUICK_READ_REACH_MS - DAY, NOW)).toBe(false);
  });
});

describe('via and thinReleases', () => {
  it('names the agreeing releases, and marks a release that agrees with too few picks', () => {
    const releases = [
      release(1, [pick(X, 5), pick(Y, 4), pick(Z, 3)]),
      release(2, [pick(X, 5), pick(Y, 4), pick(Z, 3)]),
      release(3, [pick(X, 5)]),
    ];
    const result = commonGround(releases, NONE, 30);
    expect(result.picks.map((p) => [p.id, p.via])).toEqual([
      [X, [1, 2, 3]],
      [Y, [1, 2]],
      [Z, [1, 2]],
    ]);
    expect(thinReleases(result, [1, 2, 3])).toEqual([3]);
  });
});
