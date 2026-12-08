import { describe, expect, it } from 'vitest';
import type { SlideKind } from '../../shared/wrapped';
import { buildCredits } from './credits';
import { diggerType } from './diggerType';
import { summarizeWrapped } from './summary';
import { context, input, item, on, pacificNoon, YEAR } from './wrapped.testdata';
import { ALTERNATES, trackPicker } from './tracks';

describe('buildCredits', () => {
  it('groups an artist under their own account and shows the spelling bought most', () => {
    const buys = [
      item({ artist: 'POB', bandId: 5 }),
      item({ artist: 'POB', bandId: 5 }),
      item({ artist: 'Label', sellerIsLabel: true, title: 'P.O.B - Tune' }),
    ];
    const credits = buildCredits(buys, []);
    expect(buys.map((buy) => credits.artistsOf(buy))).toEqual([
      [{ key: 'band:5', bandId: 5, member: false }],
      [{ key: 'band:5', bandId: 5, member: false }],
      [{ key: 'band:5', bandId: 5, member: false }],
    ]);
    expect(credits.nameOf('band:5')).toBe('POB');
    expect(credits.release(buys[2] ?? item()).artist).toBe('P.O.B');
  });

  it("also credits a duo's members who are known solo, keeping the duo's own key (D48)", () => {
    const buys = [
      item({ artist: 'Command D', bandId: 7 }),
      item({ artist: 'Command D & Zara', bandId: 8 }),
      item({ artist: 'Boyd & POB' }),
    ];
    const credits = buildCredits(buys, []);
    expect(credits.artistsOf(buys[1] ?? item())).toEqual([
      { key: 'band:8', bandId: 8, member: false },
      { key: 'band:7', bandId: 7, member: true },
    ]);
    // Neither Boyd nor POB is known on their own, so the duo gets no members.
    expect(credits.artistsOf(buys[2] ?? item())).toHaveLength(1);
    expect(credits.release(buys[1] ?? item()).artist).toBe('Command D & Zara');
  });
});

describe('diggerType', () => {
  it('picks the type that clears its threshold by most', () => {
    const fridayBuys = Array.from({ length: 4 }, () => item({ addedAt: pacificNoon(4, 1) }));
    const result = diggerType(context({ buys: [...fridayBuys, item(), item(), item(), item()] }));
    expect(result).toEqual({ type: 'friday-hunter', share: 0.5, reprise: 'top-artists' });
  });

  it('falls back to collector, and plays the deepest cut for a deep digger', () => {
    expect(diggerType(context({ buys: [item()] }))?.type).toBe('collector');
    expect(diggerType(context({ buys: [item({ supporterCount: 3 })] }))).toMatchObject({
      type: 'deep-digger',
      share: 1,
      reprise: 'deepest-cut',
    });
    expect(diggerType(context())).toBeNull();
  });
});

describe('trackPicker', () => {
  it('never leads two slides with one release, and keeps a few alternates', () => {
    const [a, b, c] = [item(), item(), item()];
    const pick = trackPicker(buildCredits([], []));
    expect(pick([a, b]).map(({ itemKey }) => itemKey)).toEqual([a?.itemKey, b?.itemKey]);
    expect(pick([a, a, b, c]).map(({ itemKey }) => itemKey)).toEqual([b?.itemKey, c?.itemKey]);
    expect(pick([a, b])).toEqual([]);
    const many = Array.from({ length: 10 }, () => item());
    expect(pick(many)).toHaveLength(ALTERNATES + 1);
  });
});

describe('summarizeWrapped', () => {
  it('assembles all 15 slides in story order, with tracks and hidden outcomes', () => {
    const buys = Array.from({ length: 12 }, (_, i) =>
      item({
        artist: i < 6 ? 'Main Artist' : `Artist ${i}`,
        bandId: i < 6 ? 1 : 100 + i,
        genre: 'Electronic',
        supporterCount: 10 + i,
        addedAt: on(i, 10),
      }),
    );
    const summary = summarizeWrapped(input({ buys, now: on(0, 5, YEAR + 1) }));
    const kinds: SlideKind[] = [
      'year-in-records',
      'backed',
      'deepest-cut',
      'early-supporter',
      'labels',
      'top-artists',
      'fridays',
      'your-sound',
      'crate-mate',
      'found-through-crater',
      'your-year',
      'crowd',
      'follows',
      'wishlist',
      'digger-type',
    ];
    expect(summary.slides.map((slide) => slide.kind)).toEqual(kinds);
    expect(summary).toMatchObject({ year: YEAR, eligible: true, final: true });
    expect(summary.slides.filter((slide) => slide.hidden).map((slide) => slide.kind)).toEqual([
      'backed',
      'early-supporter',
      'labels',
      'fridays',
      'crate-mate',
      'found-through-crater',
      'crowd',
      'follows',
      'wishlist',
    ]);

    const leads = summary.slides.flatMap((slide) =>
      slide.hidden || slide.kind === 'digger-type' ? [] : [slide.track[0]?.itemKey],
    );
    expect(leads[0]).toBe(buys[0]?.itemKey);
    expect(new Set(leads).size).toBe(leads.length);

    const closer = summary.slides.at(-1);
    const deepest = summary.slides[2];
    expect(closer).toMatchObject({ kind: 'digger-type', hidden: false, type: 'deep-digger' });
    if (closer?.hidden === false && deepest?.hidden === false)
      expect(closer.track).toEqual(deepest.track);
  });

  it('is not eligible under 10 buys, and not final before the year ends', () => {
    const summary = summarizeWrapped(input({ buys: [item()] }));
    expect(summary).toMatchObject({ eligible: false, final: false });
  });
});
