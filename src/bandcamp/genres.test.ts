import { expect, it } from 'vitest';
import { fixtureJson } from '../../tests/fixtures';
import { parseCollectionPage } from './collection';
import { genreName } from './genres';

const genresOf = (file: string, list?: 'wishlist_items') =>
  new Map(
    parseCollectionPage(fixtureJson(file), list).items.map((item) => [
      `${item.artist} – ${item.title}`,
      genreName(item.genreId),
    ]),
  );

it('names the genres collection pages carry', () => {
  const genres = new Map([
    ...genresOf('collection_items-p1.json'),
    ...genresOf('collection_items-p2.json'),
    ...genresOf('wishlist_items.json', 'wishlist_items'),
  ]);
  expect(genres.get('CAN – Sacrilege')).toBe('rock');
  expect(genres.get('Bill Callahan – My Days of 58')).toBe('alternative');
  expect(genres.get('Hainbach – Nuclear Drum Loops')).toBe('electronic');
  expect(genres.get('Chancha Via Circuito – Rio Arriba')).toBe('world');
  expect(
    genres.get(
      'Various Artists – Follow Me to the Popcorn: The Untold History of the Belgium Popcorn Scene',
    ),
  ).toBeNull();
});

it('has no name for an unknown id', () => {
  expect(genreName(99)).toBeNull();
  expect(genreName(null)).toBeNull();
});
