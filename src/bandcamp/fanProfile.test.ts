import { describe, expect, it } from 'vitest';
import { fixtureText } from '../../tests/fixtures';
import { ParserError } from './errors';
import { parseFanProfile } from './fanProfile';

const signedIn = fixtureText('fan-page-in-common.html');

/** The signed-in fixture with its header's genre line replaced. */
function withGenreLine(line: string | null): string {
  const replaced = signedIn.replace(
    /<li class="genre-wrapper">[\s\S]*?<\/li>/,
    line === null ? '' : `<li class="genre-wrapper">\n  ${line}\n</li>`,
  );
  if (replaced === signedIn) throw new Error('genre line not found in the fixture');
  return replaced;
}

describe('parseFanProfile', () => {
  it('reads the in-common count, collection size, genre and location signed in', () => {
    expect(parseFanProfile(signedIn)).toEqual({
      fanId: 9625999,
      username: 'otfx',
      itemCount: 857,
      inCommon: 8,
      favouriteGenre: 'Electronic',
      location: 'Berlin, Germany',
      signedIn: true,
    });
  });

  it('reads a count without a favourite genre, and a single item', () => {
    expect(parseFanProfile(withGenreLine('8 items in common')).inCommon).toBe(8);
    expect(parseFanProfile(withGenreLine('Rock, 1 item in common')).inCommon).toBe(1);
    expect(parseFanProfile(withGenreLine('Hip-Hop/Rap, 1,204 items in common')).inCommon).toBe(
      1204,
    );
  });

  it('reads 0 when signed in and the count is left out', () => {
    expect(parseFanProfile(withGenreLine('Electronic')).inCommon).toBe(0);
    expect(parseFanProfile(withGenreLine(null)).inCommon).toBe(0);
  });

  // Real header lines captured 2026-12-04 in every language Bandcamp offers (no Arabic or Chinese).
  const lines: Record<string, Record<string, string>> = JSON.parse(
    fixtureText('fan-in-common-lines.json'),
  );
  const expected = { nine: 9, one: 1, two: 2, noneWithGenre: 0, noneHipHop: 0 };
  const count = (line: string) => parseFanProfile(withGenreLine(line)).inCommon;

  it.each(Object.entries(expected))('reads "%s" in every language Bandcamp offers', (name, n) => {
    for (const [lang, line] of Object.entries(lines[name] ?? {})) {
      expect(count(line), `${lang}: ${line}`).toBe(n);
    }
    expect(Object.keys(lines[name] ?? {})).toHaveLength(6);
  });

  it('reads languages we have not captured: other separators, grouping, no genre', () => {
    expect(count('Jazz, 1 234 articles en commun')).toBe(1234);
    expect(count('Jazz, 1.234 gemeinsame Artikel')).toBe(1234);
    expect(count('1,234 items in common')).toBe(1234);
    expect(count('1 234 articles en commun')).toBe(1234);
    expect(count('Metal、1,234件のアイテムが共通')).toBe(1234);
    expect(count('Metal，1 件共同物品')).toBe(1);
    expect(count('Metal، 9 عناصر مشتركة')).toBe(9);
    expect(count('Metal，１２件')).toBe(12);
    expect(count('9件のアイテムが共通')).toBe(9);
  });

  it('skips a number in the genre', () => {
    expect(count('2000s, 5 items in common')).toBe(5);
    expect(count('80s Rock, 3 articles en commun')).toBe(3);
    expect(count('80s Rock、3件のアイテムが共通')).toBe(3);
    expect(count('2000s Rock')).toBe(0);
  });

  it('throws on a line with a count position but no count, rather than reading 0', () => {
    expect(() => count('Electronic, in common with you')).toThrow(ParserError);
    expect(() => count('Electronic、共通のアイテム')).toThrow(ParserError);
  });

  it('throws when the header is missing rather than reading 0', () => {
    const noHeader = signedIn.replace(/<ol class="info-items"/, '<ol class="facts"');
    expect(() => parseFanProfile(noHeader)).toThrow(ParserError);
  });

  it('has no count logged out, where Bandcamp never shows one', () => {
    expect(parseFanProfile(fixtureText('fan-page-medium.html'))).toMatchObject({
      fanId: 1138719,
      itemCount: 122,
      inCommon: null,
      favouriteGenre: 'Alternative',
      signedIn: false,
    });
  });

  it('has no count on your own page', () => {
    expect(parseFanProfile(fixtureText('me-fan-page.html'))).toMatchObject({
      inCommon: null,
      signedIn: true,
    });
  });

  it('throws ParserError on a page without fan data', () => {
    expect(() => parseFanProfile(fixtureText('album-page.html'))).toThrow(ParserError);
  });
});
