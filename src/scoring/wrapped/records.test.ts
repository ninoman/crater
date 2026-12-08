import { describe, expect, it } from 'vitest';
import { deepestCut } from './deepestCut';
import { earlySupporter } from './earlySupporter';
import { context, item, on, shown, YEAR } from './wrapped.testdata';
import { yearInRecords } from './yearInRecords';

describe('yearInRecords', () => {
  it('counts albums and tracks, firsts, wishlist adds and last year', () => {
    const old = item({ artist: 'Old Friend', bandId: 1, addedAt: on(3, 1, YEAR - 1) });
    const again = item({ artist: 'Old Friend', bandId: 1, addedAt: on(1, 1) });
    const fresh = item({
      itemKey: 't50',
      artist: 'New One',
      bandId: 2,
      label: { id: 9, name: 'Label' },
      addedAt: on(0, 3),
    });
    const slide = shown(
      yearInRecords(
        context({ buys: [old, again, fresh], wishlist: [item({ addedAt: on(2, 2) })] }),
      ),
    );
    expect(slide.buys).toEqual({ albums: 1, tracks: 1 });
    expect(slide.newArtists).toBe(1);
    expect(slide.newLabels).toBe(1);
    expect(slide.wishlistAdds).toBe(1);
    expect(slide.lastYear).toEqual({ albums: 1, tracks: 0 });
    expect(slide.firstBuy.itemKey).toBe(fresh.itemKey);
    expect(slide.candidates[0]).toBe(fresh);
  });

  it('is hidden without buys this year', () => {
    expect(yearInRecords(context()).hidden).toBe(true);
  });
});

describe('deepestCut', () => {
  it('finds the rarest buy and the share under 50 owners', () => {
    const rare = item({ supporterCount: 3 });
    const slide = shown(
      deepestCut(
        context({
          buys: [item({ supporterCount: 400 }), rare, item({ supporterCount: 40 }), item()],
        }),
      ),
    );
    expect(slide.release.itemKey).toBe(rare.itemKey);
    expect(slide.owners).toBe(3);
    expect(slide.rareShare).toBeCloseTo(2 / 3);
  });

  it('is hidden when no buy has an owner count', () => {
    expect(deepestCut(context({ buys: [item()] })).hidden).toBe(true);
  });
});

describe('earlySupporter', () => {
  it('counts the first ten buyers, or the first 10 % of a big crowd, once others followed', () => {
    const early = item({ supporterCount: 5, addedAt: on(2, 10) });
    // Crater read 2 of Bandcamp's 300 owners: the place counts, the owners are Bandcamp's.
    const partial = item({ supporterCount: 300, addedAt: on(2, 10) });
    // Last of the three: nobody followed you yet.
    const last = item({ supporterCount: 3, addedAt: on(2, 10) });
    const crowd = (place: number) =>
      Array.from({ length: 199 }, (_, n) => (n < place - 1 ? on(0, 1 + (n % 28)) : on(11, 1)));
    // #15 of 200 is past the first ten but inside the first 10 % (20); #25 is not, though it
    // would be inside a quarter (maintainer kept 10 %, 2026-12-07).
    const inCrowd = item({ supporterCount: 200, addedAt: on(2, 10) });
    const lateInCrowd = item({ supporterCount: 200, addedAt: on(2, 10) });
    const slide = shown(
      earlySupporter(
        context({
          buys: [early, partial, last, inCrowd, lateInCrowd],
          otherBuyers: new Map([
            [early.matchKey, [on(2, 1), on(4, 1), on(5, 1), on(6, 1)]],
            [partial.matchKey, [on(4, 1)]],
            [last.matchKey, [on(0, 1), on(1, 1)]],
            [inCrowd.matchKey, crowd(15)],
            [lateInCrowd.matchKey, crowd(25)],
          ]),
        }),
      ),
    );
    expect(slide.count).toBe(3);
    expect(slide.picks.map(({ position, ownersNow }) => [position, ownersNow])).toEqual([
      [1, 300],
      [2, 5],
      [15, 200],
    ]);
  });

  it('is hidden with no early buys', () => {
    expect(earlySupporter(context({ buys: [item()] })).hidden).toBe(true);
  });
});
