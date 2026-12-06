import { describe, expect, it } from 'vitest';
import { labels, topArtists } from './backers';
import { context, item, on, purchase, shown } from './testData';

describe('labels', () => {
  it('ranks labels by buys, ties to the most recent, with about what reached them', () => {
    const hyperdub = { id: 7, name: 'Hyperdub' };
    const warp = { id: 8, name: 'Warp' };
    const newest = item({ label: hyperdub, addedAt: on(9, 1) });
    const slide = shown(
      labels(
        context({
          buys: [
            item({ label: warp, addedAt: on(1, 1) }),
            item({ itemKey: 'a900', label: hyperdub, addedAt: on(2, 1) }),
            newest,
            item({ label: warp, addedAt: on(3, 1) }),
            item(),
          ],
          purchases: [purchase({ itemKey: 'a900', paid: 10 })],
        }),
      ),
    );
    expect(slide.labels.map(({ name, buys }) => [name, buys])).toEqual([
      ['Hyperdub', 2],
      ['Warp', 2],
    ]);
    expect(slide.labels[0]?.reached?.amount).toBeCloseTo(8.2);
    expect(slide.candidates[0]).toBe(newest);
  });

  it('is hidden with no labels', () => {
    expect(labels(context({ buys: [item()] })).hidden).toBe(true);
  });
});

describe('topArtists', () => {
  it('credits the real artist on label releases and merges name variants', () => {
    const first = item({ artist: 'P.O.B', bandId: 5, addedAt: on(0, 2) });
    const slide = shown(
      topArtists(
        context({
          buys: [
            first,
            item({ artist: 'POB', bandId: 5, addedAt: on(2, 2) }),
            item({ artist: 'MBM', sellerIsLabel: true, title: 'P.O.B - Kiril', addedAt: on(3, 2) }),
            item({ artist: 'Other', addedAt: on(4, 2) }),
          ],
        }),
      ),
    );
    expect(slide.artists[0]).toMatchObject({ name: 'P.O.B', bandId: 5, buys: 3, reached: null });
    expect(slide.candidates[0]).toBe(first);
  });

  it('is hidden when no artist was bought twice', () => {
    expect(topArtists(context({ buys: [item(), item()] }))).toMatchObject({
      hidden: true,
      reason: 'too-few',
    });
  });
});
