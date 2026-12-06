import { describe, expect, it } from 'vitest';
import { deepestCut } from './deepestCut';
import { earlySupporter } from './earlySupporter';
import { context, item, on, shown, YEAR } from './testData';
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
  it('places you among buyers when Crater read them all, and skips partial lists', () => {
    const early = item({ supporterCount: 5, addedAt: on(2, 10) });
    const partial = item({ supporterCount: 300, addedAt: on(2, 10) });
    const late = item({ supporterCount: 3, addedAt: on(2, 10) });
    const slide = shown(
      earlySupporter(
        context({
          buys: [early, partial, late],
          otherBuyers: new Map([
            [early.matchKey, [on(2, 1), on(4, 1), on(5, 1), on(6, 1)]],
            [partial.matchKey, [on(4, 1)]],
            [late.matchKey, [on(0, 1), on(1, 1)]],
          ]),
        }),
      ),
    );
    expect(slide.count).toBe(1);
    expect(slide.picks).toEqual([
      { release: expect.objectContaining({ itemKey: early.itemKey }), position: 2, ownersNow: 5 },
    ]);
  });

  it('is hidden with no early buys', () => {
    expect(earlySupporter(context({ buys: [item()] })).hidden).toBe(true);
  });
});
