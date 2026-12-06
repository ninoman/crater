import { describe, expect, it } from 'vitest';
import { subGenre } from './genreTags';
import { context, item, on, shown, YEAR } from './testData';
import { yourSound } from './yourSound';

describe('subGenre', () => {
  it('merges spellings and drops what isn’t a genre', () => {
    expect(subGenre('Hip Hop')).toBe('hip-hop');
    expect(subGenre('dnb')).toBe('drum and bass');
    expect(subGenre('United Kingdom')).toBeNull();
    expect(subGenre('chill')).toBeNull();
    expect(subGenre('cassette')).toBeNull();
  });
});

describe('yourSound', () => {
  const electronic = (tags: string[]) => item({ genre: 'Electronic', tags });

  it('leads with Bandcamp genres, then sub-genres over the thresholds', () => {
    const typical = electronic(['electronic', 'dub techno', 'ambient', 'Berlin']);
    const buys = [
      electronic(['dub techno', 'ambient']),
      electronic(['dub techno', 'ambient']),
      typical,
      electronic(['house']),
      item({ genre: 'Jazz', tags: ['free jazz'] }),
      item(),
    ];
    const ownTags = new Map(buys.map((buy) => [buy.itemKey, ['late night']]));
    const slide = shown(
      yourSound(
        context({
          buys: [...buys, item({ genre: 'Rock', addedAt: on(1, 1, YEAR - 1) })],
          ownTags,
        }),
      ),
    );
    expect(slide.genres).toEqual([
      { name: 'Electronic', buys: 4, share: 4 / 6 },
      { name: 'Jazz', buys: 1, share: 1 / 6 },
    ]);
    expect(slide.subGenres.map(({ name }) => name)).toEqual(['ambient', 'dub techno']);
    expect(slide.lastYearTop).toBe('Rock');
    // Only 6 tagged: too few for your own words.
    expect(slide.ownWords).toEqual([]);
    expect(slide.candidates[0]?.matchKey).toBe(buys[0]?.matchKey);
  });

  it('adds your own words once enough of the year is tagged', () => {
    const buys = Array.from({ length: 10 }, () => electronic([]));
    const ownTags = new Map(buys.map((buy) => [buy.itemKey, ['late night']]));
    expect(shown(yourSound(context({ buys, ownTags }))).ownWords).toEqual(['late night']);
  });

  it('is hidden without genres', () => {
    expect(yourSound(context({ buys: [item()] })).hidden).toBe(true);
  });
});
