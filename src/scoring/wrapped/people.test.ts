import { describe, expect, it } from 'vitest';
import { keyToNumber } from '../../bandcamp';
import { crateMate, crowd } from './crateMate';
import { foundThroughCrater } from './foundThroughCrater';
import { context, item, on, shown, YEAR } from './wrapped.testdata';
import type { WrappedCrateMate, WrappedItem } from './types';

const mate = (
  fanId: number,
  owned: [WrappedItem, number][],
  lately: number | null = null,
): WrappedCrateMate => ({
  fan: { fanId, name: `Fan ${fanId}`, username: `fan${fanId}`, url: '', imageId: null },
  lately,
  matchIds: Float64Array.from(owned.map(([owned]) => keyToNumber(owned.matchKey))),
  matchTimes: Float64Array.from(owned.map(([, at]) => at)),
});

describe('crateMate', () => {
  const rare = item({ supporterCount: 4 });
  const common = item({ supporterCount: 90 });
  const other = item();

  it('picks the fan who bought most of your releases this year', () => {
    const slide = shown(
      crateMate(
        context({
          buys: [rare, common, other],
          crateMates: [
            mate(1, [
              [rare, on(3, 1)],
              [common, on(4, 1)],
            ]),
            // Lately is high, but their copies were bought last year.
            mate(
              2,
              [
                [rare, on(3, 1, YEAR - 1)],
                [common, on(3, 1, YEAR - 1)],
                [other, on(3, 1)],
              ],
              0.9,
            ),
          ],
        }),
      ),
    );
    expect(slide.fan.fanId).toBe(1);
    expect(slide.shared).toBe(2);
    expect(slide.candidates[0]).toBe(rare);
  });

  it('is hidden with under two shared buys', () => {
    expect(
      crateMate(context({ buys: [rare], crateMates: [mate(1, [[rare, on(3, 1)]])] })),
    ).toMatchObject({ hidden: true, reason: 'too-few' });
  });
});

describe('crowd', () => {
  it('counts your database and plays the buy most crate mates own', () => {
    const shared = item();
    const once = item();
    const slide = shown(
      crowd(
        context({
          buys: [once, shared],
          crowd: { fans: 4210, collections: 3900 },
          crateMates: [
            mate(1, [
              [shared, 0],
              [once, 0],
            ]),
            mate(2, [[shared, 0]]),
          ],
        }),
      ),
    );
    expect(slide).toMatchObject({ fans: 4210, collections: 3900, crateMates: 2 });
    expect(slide.candidates[0]).toBe(shared);
  });

  it('is hidden with an empty database', () => {
    expect(crowd(context()).hidden).toBe(true);
  });
});

describe('foundThroughCrater', () => {
  it('counts releases previewed in Crater before you bought or wishlisted them', () => {
    const found = item({ addedAt: on(5, 10) });
    const heardLater = item({ addedAt: on(5, 10) });
    const wished = item({ addedAt: on(6, 1) });
    const slide = shown(
      foundThroughCrater(
        context({
          buys: [found, heardLater, item()],
          wishlist: [wished],
          heard: [
            { matchKey: found.matchKey, heardAt: on(5, 9), source: 'preview' },
            { matchKey: heardLater.matchKey, heardAt: on(5, 11), source: 'preview' },
            { matchKey: wished.matchKey, heardAt: on(5, 30), source: 'preview' },
            { matchKey: 'a999', heardAt: on(1, 1), source: 'bandcamp' },
          ],
        }),
      ),
    );
    expect(slide).toMatchObject({ bought: 1, wishlisted: 1, previewed: 3 });
    expect(slide.candidates).toEqual([found]);
  });

  it('is hidden when nothing was previewed first', () => {
    expect(foundThroughCrater(context({ buys: [item()] })).hidden).toBe(true);
  });
});
