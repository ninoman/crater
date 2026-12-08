import { describe, expect, it } from 'vitest';
import { follows } from './follows';
import { parseLocation } from './places';
import { context, on, shown, YEAR } from './wrapped.testdata';
import type { WrappedFollow } from './types';
import { wishlist } from './wishlist';
import { item } from './wrapped.testdata';

describe('parseLocation', () => {
  it('reads countries, regions and known cities', () => {
    expect(parseLocation('Leeds, UK')).toEqual({ city: 'Leeds', country: 'GB' });
    expect(parseLocation('Queens, New York')).toEqual({ city: 'Queens', country: 'US' });
    expect(parseLocation('Berlin, Germany')).toEqual({ city: 'Berlin', country: 'DE' });
    expect(parseLocation('Tokyo')).toEqual({ city: 'Tokyo', country: 'JP' });
    expect(parseLocation('Japan')).toEqual({ city: '', country: 'JP' });
    expect(parseLocation('Montréal, Québec')).toEqual({ city: 'Montréal', country: 'CA' });
  });

  it('lets a known city settle names shared by two countries', () => {
    expect(parseLocation('Atlanta, Georgia')?.country).toBe('US');
    expect(parseLocation('Tbilisi, Georgia')?.country).toBe('GE');
    expect(parseLocation('Seattle, WA')?.country).toBe('US');
  });

  it('leaves the unplaceable to the footnote', () => {
    expect(parseLocation('The Moon')).toEqual({ city: 'The Moon', country: null });
    expect(parseLocation('')).toBeNull();
  });
});

describe('follows', () => {
  const band = (id: number, location: string | null, followedAt = on(1, 1)): WrappedFollow => ({
    kind: 'band',
    id,
    name: `Band ${id}`,
    location,
    followedAt,
  });

  it('ranks this year’s cities and countries and plays the top city’s newest release', () => {
    const newest = {
      release: { itemKey: 'a5' as const, title: 'New', artist: 'Band 1', url: '', artId: null },
      matchKey: 'a5' as const,
      bandId: 1,
      releasedAt: on(10, 1),
    };
    const slide = shown(
      follows(
        context({
          follows: [
            band(1, 'Leeds, UK'),
            band(6, 'Leeds, UK'),
            // Followed last year: not a new follow, so not counted in the places either.
            band(2, 'Leeds, UK', on(1, 1, YEAR - 1)),
            band(3, 'Berlin, Germany'),
            band(4, 'Nowhere Special'),
            { ...band(5, 'London'), kind: 'fan' },
          ],
          followReleases: [{ ...newest, releasedAt: on(1, 1), matchKey: 'a4' }, newest],
        }),
      ),
    );
    expect(slide.newFollows).toBe(5);
    expect(slide.topCities).toEqual([
      { name: 'Leeds', follows: 2 },
      { name: 'Berlin', follows: 1 },
    ]);
    expect(slide.topCountries[0]).toEqual({ name: 'United Kingdom', code: 'GB', follows: 2 });
    expect(slide.countries).toBe(2);
    expect(slide.somewhere).toBe(1);
    expect(slide.candidates[0]).toBe(newest);
  });

  it('is hidden with no follows', () => {
    expect(follows(context()).hidden).toBe(true);
  });
});

describe('wishlist', () => {
  it('counts adds, finds the longest wait and wishes from follows', () => {
    const oldest = item({ addedAt: on(2, 1, YEAR - 3) });
    const fromFollow = item({ addedAt: on(4, 1) });
    const slide = shown(
      wishlist(
        context({
          wishlist: [item({ addedAt: on(3, 1) }), oldest, fromFollow],
          followReleases: [
            {
              release: { itemKey: fromFollow.itemKey, title: '', artist: '', url: '', artId: null },
              matchKey: fromFollow.matchKey,
              bandId: 1,
              releasedAt: on(3, 20),
            },
          ],
        }),
      ),
    );
    expect(slide.adds).toBe(2);
    expect(slide.longestWaiting).toEqual({
      release: expect.objectContaining({ itemKey: oldest.itemKey }),
      since: oldest.addedAt,
    });
    expect(slide.fromFollows).toBe(1);
    expect(slide.candidates[0]).toBe(oldest);
  });

  it('is hidden with an empty wishlist', () => {
    expect(wishlist(context()).hidden).toBe(true);
  });
});
