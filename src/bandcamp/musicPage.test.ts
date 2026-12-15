import { describe, expect, it } from 'vitest';
import { fixtureText } from '../../tests/fixtures';
import { ParserError } from './errors';
import { parseMusicPage } from './musicPage';

const page = parseMusicPage(fixtureText('music-page-label.html'));
const byKey = (key: string) => page.releases.find((r) => r.itemKey === key);

describe('parseMusicPage', () => {
  it('reads the account and its label flag', () => {
    expect(page).toMatchObject({
      bandId: 3648395603,
      name: 'Peacefrog Records',
      url: 'https://peacefrog.bandcamp.com',
      isLabel: true,
    });
  });

  it("reads the label's own cards with absolute URLs and the artist line", () => {
    expect(byKey('a2474777627')).toEqual({
      itemKey: 'a2474777627',
      sellerId: 3648395603,
      title: 'Inhabit The Machines',
      artist: 'Neil Landstrumm',
      artId: 2518444005,
      url: 'https://peacefrog.bandcamp.com/album/inhabit-the-machines',
    });
  });

  it("reads a roster account's card, without the label query", () => {
    expect(byKey('a376626074')).toMatchObject({
      sellerId: 885044373,
      title: 'CAUSE & EFFECT VOL.1',
      artist: 'Michael J. Blood',
      url: 'https://mjblood.bandcamp.com/album/cause-effect-vol-1',
    });
  });

  it('reads items from data-client-items, tracks as tracks', () => {
    expect(byKey('a679430170')).toMatchObject({
      sellerId: 3648395603,
      artist: 'Neil Landstrumm',
      url: 'https://peacefrog.bandcamp.com/album/m-cap-ep',
    });
    expect(byKey('t1130222340')).toBeUndefined();
    expect(page.releases.some((r) => r.itemKey.startsWith('t'))).toBe(true);
  });

  it('lists every item once', () => {
    const keys = page.releases.map((r) => r.itemKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(14);
  });

  it('merges a card that is also a client item', () => {
    const html = fixtureText('music-page-label.html').replace(
      '&quot;id&quot;:679430170,',
      '&quot;id&quot;:2474777627,',
    );
    expect(parseMusicPage(html).releases).toHaveLength(13);
  });

  it("falls back to the account's name when a card has no artist line", () => {
    const html = `<script data-band="{&quot;id&quot;:1,&quot;name&quot;:&quot;Solo&quot;,&quot;url&quot;:&quot;https://solo.bandcamp.com&quot;}"></script>
<li data-item-id="album-5" data-band-id="1" class="x"><a href="/album/y"><img src="https://f4.bcbits.com/img/a77_2.jpg"><p class="title">Why</p></a></li>`;
    expect(parseMusicPage(html)).toMatchObject({
      isLabel: false,
      releases: [
        { artist: 'Solo', title: 'Why', artId: 77, url: 'https://solo.bandcamp.com/album/y' },
      ],
    });
  });

  it("falls back to the account's name when a client item has no artist", () => {
    const html = fixtureText('music-page-label.html').replace(
      '&quot;artist&quot;:&quot;Neil Landstrumm&quot;,&quot;band_id&quot;:3648395603,&quot;id&quot;:679430170',
      '&quot;band_id&quot;:3648395603,&quot;id&quot;:679430170',
    );
    expect(parseMusicPage(html).releases.find((r) => r.itemKey === 'a679430170')).toMatchObject({
      artist: 'Peacefrog Records',
    });
  });

  it('throws ParserError for a page that is not an account', () => {
    expect(() => parseMusicPage('<html></html>')).toThrow(ParserError);
  });
});
