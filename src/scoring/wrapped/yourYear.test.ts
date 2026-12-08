import { describe, expect, it } from 'vitest';
import { longestWeekRun, weekOf } from './dates';
import { hemisphere, seasonOf } from './hemisphere';
import { context, item, on, shown } from './wrapped.testdata';
import { yourYear } from './yourYear';

describe('weeks', () => {
  it('starts weeks on Monday and finds the longest run', () => {
    // 2026-01-04 is a Sunday, 2026-01-05 a Monday.
    expect(weekOf(on(0, 5))).toBe(weekOf(on(0, 4)) + 1);
    expect(longestWeekRun([on(0, 5), on(0, 12), on(0, 19), on(1, 16), on(0, 6)])).toBe(3);
    expect(longestWeekRun([])).toBe(0);
  });
});

describe('hemisphere', () => {
  it('names seasons only where the time zone is clear', () => {
    expect(hemisphere('Europe/London')).toBe('north');
    expect(hemisphere('Australia/Melbourne')).toBe('south');
    expect(hemisphere('Asia/Singapore')).toBeNull();
    expect(seasonOf(0, 'America/New_York')).toBe('winter');
    expect(seasonOf(0, 'America/Argentina/Buenos_Aires')).toBe('summer');
    expect(seasonOf(0, 'Africa/Lagos')).toBeNull();
  });
});

describe('yourYear', () => {
  const buy = (month: number, fields = {}) =>
    item({ addedAt: on(month, 10), genre: 'Ambient', ...fields });

  it('builds the month strip and season cards, merging two quiet seasons', () => {
    const rare = buy(1, { supporterCount: 2 });
    const buys = [
      buy(0),
      buy(0),
      rare,
      buy(1, { genre: 'Dub' }),
      buy(2),
      buy(2),
      buy(2),
      buy(2),
      buy(3),
      buy(4),
    ];
    const slide = shown(yourYear(context({ buys, timeZone: 'Europe/Berlin' })));

    expect(slide.months).toHaveLength(12);
    expect(slide.months[2]).toEqual({ buys: 4, topGenre: 'Ambient' });
    expect(slide.months[11]).toEqual({ buys: 0, topGenre: null });
    expect(slide.busiestMonth).toBe(2);
    expect(slide.longestWeekRun).toBe(1);

    const [winter, spring, quiet] = slide.seasons;
    expect(slide.seasons).toHaveLength(3);
    expect(winter).toMatchObject({ months: [0, 2], name: 'winter', buys: 8, topGenre: 'Ambient' });
    expect(winter?.standout?.itemKey).toBe(rare.itemKey);
    expect(spring).toMatchObject({ months: [3, 5], buys: 2, topGenre: null });
    expect(quiet).toMatchObject({ months: [6, 11], name: null, buys: 0, standout: null });
  });

  it('shows the strip alone under 10 buys', () => {
    expect(shown(yourYear(context({ buys: [buy(0)] }))).seasons).toEqual([]);
  });

  it('is hidden without buys', () => {
    expect(yourYear(context()).hidden).toBe(true);
  });
});
