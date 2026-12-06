import { describe, expect, it } from 'vitest';
import { artistKey, type CreditableItem, creditedArtists } from './creditedArtists';

const track = (artist: string, title: string, compilation = false): CreditableItem => ({
  itemKey: 't1',
  artist,
  title,
  compilation,
});
const album = (artist: string, title: string, compilation = false): CreditableItem => ({
  ...track(artist, title, compilation),
  itemKey: 'a1',
});
const known = new Set(['boyd', 'pob', 'taylor', 'riohv', 'priori'].map(artistKey));
const names = (item: CreditableItem, sellerIsLabel = false) =>
  creditedArtists(item, sellerIsLabel, known);

describe('artistKey', () => {
  it('folds the variants of one name together', () => {
    expect(artistKey('P.O.B')).toBe(artistKey('POB'));
    expect(artistKey('The Field')).toBe(artistKey('field'));
    expect(artistKey('Boyd & POB')).toBe(artistKey('boyd  and pob'));
  });
});

describe('creditedArtists', () => {
  it('reads the artist from the title on a label account', () => {
    expect(names(track('MBM', 'Giuseppe Falivene - Kiril'), true)).toEqual({
      kind: 'artists',
      names: ['Giuseppe Falivene'],
    });
  });

  it('skips a leading position code', () => {
    expect(names(track('Label', 'B1 - Nico Lampariello - Ritmo De Arranque'), true)).toEqual({
      kind: 'artists',
      names: ['Nico Lampariello'],
    });
  });

  it('keeps the artist line when the title prefix is already in it', () => {
    expect(names(track('Resodance', 'Resodance - Surface'), true)).toEqual({
      kind: 'artists',
      names: ['Resodance'],
    });
    expect(names(track('Weirdvin / Edvin Wikner', 'Weirdvin - Morphing'), true)).toEqual({
      kind: 'artists',
      names: ['Weirdvin / Edvin Wikner'],
    });
  });

  it("doesn't read titles on a one-artist account", () => {
    expect(names(track('Resodance', 'IL-6 - Lhasa'))).toEqual({
      kind: 'artists',
      names: ['Resodance'],
    });
  });

  it('splits only between artists you know', () => {
    expect(names(track('Boyd & P.O.B', 'Tune'))).toEqual({
      kind: 'artists',
      names: ['Boyd', 'P.O.B'],
    });
    expect(names(track('Riohv, Priori', 'Tune'))).toEqual({
      kind: 'artists',
      names: ['Riohv', 'Priori'],
    });
    expect(names(track('Simon & Garfunkel', 'Tune'))).toEqual({
      kind: 'artists',
      names: ['Simon & Garfunkel'],
    });
  });

  it('credits the lead artist of a feature, and the track artist of a remix', () => {
    expect(names(track('Label', 'POB feat. Taylor - Tune (Boyd Remix)'), true)).toEqual({
      kind: 'artists',
      names: ['POB'],
    });
    expect(names(track('Riohv (ft. Someone)', 'Tune'))).toEqual({
      kind: 'artists',
      names: ['Riohv'],
    });
  });

  it('credits the label for a whole compilation, and the track artist for one of its tracks', () => {
    expect(names(album('Various Artists', 'Summer Sampler'))).toEqual({ kind: 'label' });
    expect(names(album('Hyperdub', 'Hyperdub 10.1', true))).toEqual({ kind: 'label' });
    expect(names(track('Various Artists', 'Kode9 - Black Sun', true))).toEqual({
      kind: 'artists',
      names: ['Kode9'],
    });
    expect(names(track('V/A', 'Untitled'))).toEqual({ kind: 'label' });
  });
});
