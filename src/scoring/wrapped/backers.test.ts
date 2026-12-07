import { describe, expect, it } from 'vitest';
import { labels, topArtists } from './backers';
import { context, item, on, purchase, shown } from './wrapped.testdata';

type Label = { id: number; name: string };

describe('labels', () => {
  it('ranks labels by releases, then tracks, then recency, with about what reached them', () => {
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
    expect(slide.labels.map(({ name, releases, tracks }) => [name, releases, tracks])).toEqual([
      ['Hyperdub', 2, 0],
      ['Warp', 2, 0],
    ]);
    expect(slide.labels[0]?.reached?.amount).toBeCloseTo(8.2);
    expect(slide.candidates[0]).toBe(newest);
  });

  it('ranks one album above any number of single tracks, and tracks break ties', () => {
    const [a, b, c] = [1, 2, 3].map((id) => ({ id, name: `L${id}` })) as [Label, Label, Label];
    const track = (n: number, label: Label) => item({ itemKey: `t${n}`, label, addedAt: on(n, 1) });
    const slide = shown(
      labels(
        context({
          buys: [
            item({ itemKey: 'a1', label: a, addedAt: on(1, 1) }),
            track(2, b),
            track(3, b),
            track(4, b),
            item({ itemKey: 'a5', label: c, addedAt: on(5, 1) }),
            track(6, c),
          ],
        }),
      ),
    );
    expect(slide.labels.map(({ name, releases, tracks }) => [name, releases, tracks])).toEqual([
      ['L3', 1, 1],
      ['L1', 1, 0],
      ['L2', 0, 3],
    ]);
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
    expect(slide.artists[0]).toMatchObject({
      name: 'P.O.B',
      bandId: 5,
      releases: 3,
      tracks: 0,
      reached: null,
    });
    expect(slide.candidates[0]).toBe(first);
  });

  it("counts a duo's buys for each member who is an artist on their own (D48)", () => {
    const slide = shown(
      topArtists(
        context({
          buys: [
            item({ artist: 'Command D', addedAt: on(1, 1) }),
            item({ artist: 'Command D & Zara', itemKey: 't900', addedAt: on(2, 1) }),
            item({ artist: 'Command D & Zara', addedAt: on(3, 1) }),
          ],
          purchases: [purchase({ itemKey: 't900', kind: 'track', paid: 10 })],
        }),
      ),
    );
    // Zara has no solo buy or follow, so only Command D gains the duo's credits.
    expect(slide.artists.map(({ name, releases, tracks }) => [name, releases, tracks])).toEqual([
      ['Command D', 2, 1],
      ['Command D & Zara', 1, 1],
    ]);
    // The duo's whole share goes to the duo and to the member: no money is split with a member.
    expect(slide.artists[0]?.reached?.amount).toBeCloseTo(8.2);
    expect(slide.artists[1]?.reached?.amount).toBeCloseTo(8.2);
  });

  it('is hidden when no artist was bought twice', () => {
    expect(topArtists(context({ buys: [item(), item()] }))).toMatchObject({
      hidden: true,
      reason: 'too-few',
    });
  });
});
