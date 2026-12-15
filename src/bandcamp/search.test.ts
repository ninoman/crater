import { describe, expect, it } from 'vitest';
import { fixtureJson } from '../../tests/fixtures';
import { ParserError } from './errors';
import { parseAlbumSearch, parseBandSearch } from './search';

describe('parseBandSearch', () => {
  it('reads the account', () => {
    expect(parseBandSearch(fixtureJson('search-bands.json'))).toEqual([
      {
        bandId: 4091626084,
        name: 'Neil Landstrumm',
        url: 'https://neillandstrumm.bandcamp.com',
        isLabel: false,
      },
    ]);
  });

  it('is empty when nothing matched', () => {
    expect(parseBandSearch({ auto: { results: [] } })).toEqual([]);
  });

  it('throws ParserError on an exception answer', () => {
    expect(() =>
      parseBandSearch({ __api_special__: 'exception', error_type: 'Endpoints::MissingParamError' }),
    ).toThrow(ParserError);
  });
});

describe('parseAlbumSearch', () => {
  const releases = parseAlbumSearch(fixtureJson('search-albums.json'));

  it('reads the release, its artist line and its seller', () => {
    expect(releases[0]).toEqual({
      itemKey: 'a2061101109',
      sellerId: 4091626084,
      title: 'Doberman EP',
      artist: 'Neil Landstrumm',
      artId: 3644936033,
      url: 'https://neillandstrumm.bandcamp.com/album/doberman-ep',
    });
  });

  it('finds releases on other accounts and collaborations', () => {
    expect(new Set(releases.map((r) => r.sellerId)).size).toBe(12);
    expect(releases.some((r) => r.artist === 'Neil Landstrumm & Brain Rays')).toBe(true);
  });

  it('throws ParserError when an album has no seller', () => {
    expect(() =>
      parseAlbumSearch({ auto: { results: [{ type: 'a', id: 1, name: 'x' }] } }),
    ).toThrow(ParserError);
  });

  it('skips results of other types', () => {
    expect(parseAlbumSearch({ auto: { results: [{ type: 't', id: 1, name: 'x' }] } })).toEqual([]);
  });
});
