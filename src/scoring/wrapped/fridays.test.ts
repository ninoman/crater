import { describe, expect, it } from 'vitest';
import { BANDCAMP_FRIDAYS, bandcampFriday, fridays } from './fridays';
import { context, item, pacificNoon, shown } from './wrapped.testdata';

describe('bandcampFriday', () => {
  it('reads the date in Pacific time', () => {
    expect(bandcampFriday(Date.UTC(2026, 4, 1, 20))).toBe('2026-05-01');
    // 05:00 UTC on 2 May is still 1 May in California.
    expect(bandcampFriday(Date.UTC(2026, 4, 2, 5))).toBe('2026-05-01');
    expect(bandcampFriday(Date.UTC(2026, 4, 2, 9))).toBeNull();
  });

  it('lists only Fridays', () => {
    for (const date of Object.values(BANDCAMP_FRIDAYS).flat()) {
      expect(new Date(`${date}T12:00:00Z`).getUTCDay(), date).toBe(5);
    }
  });
});

describe('fridays', () => {
  it('counts Friday buys and finds the biggest Friday', () => {
    const may = item({ addedAt: pacificNoon(4, 1) });
    const biggest = item({ addedAt: pacificNoon(9, 2) });
    const slide = shown(
      fridays(
        context({
          buys: [
            may,
            biggest,
            item({ itemKey: 't77', addedAt: pacificNoon(9, 2) }),
            item({ addedAt: pacificNoon(9, 3) }),
          ],
        }),
      ),
    );
    expect(slide.buys).toEqual({ albums: 2, tracks: 1 });
    expect(slide.fridaysUsed).toBe(2);
    expect(slide.fridays).toBe(8);
    expect(slide.biggest).toEqual({ date: '2026-10-02', buys: 2 });
    expect(slide.candidates[0]).toBe(biggest);
    // Every Friday buy shows, the biggest Friday's first.
    expect(slide.covers).toEqual([biggest, slide.candidates[1], may]);
  });

  it('is hidden at 0 Friday buys', () => {
    expect(fridays(context({ buys: [item({ addedAt: pacificNoon(9, 3) })] }))).toMatchObject({
      hidden: true,
      reason: 'no-data',
    });
  });
});
