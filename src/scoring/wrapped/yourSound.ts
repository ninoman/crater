// Slide 8: your top genres. Bandcamp's own main genre leads; its release tags add sub-genres;
// your own Crater tags get one line when you tagged enough (decisions §44, research §1c).

import type { GenreCount, YourSoundSlide } from '../../shared/wrapped';
import { buysIn, type WrappedContext } from './context';
import { subGenre } from './genreTags';
import { hidden, type Scored, type WrappedItem } from './types';

const TOP = 5;
/** A sub-genre shows only on this share of the year's buys... */
const MIN_SUB_SHARE = 0.05;
/** ...and at least this many releases. */
const MIN_SUB_BUYS = 3;
/** Your own tags need this many of the year's buys tagged. */
const MIN_OWN_TAGGED = 10;

function counted(names: Iterable<string>, total: number, minBuys = 1): GenreCount[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .filter(([, buys]) => buys >= minBuys)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([name, buys]) => ({ name, buys, share: buys / total }));
}

/** The sub-genres one release carries, once each, without its own genre's name. */
export function subGenresOf(item: WrappedItem): string[] {
  const genre = item.genre?.toLowerCase();
  const names = item.tags
    .map(subGenre)
    .filter((name): name is string => name !== null && name !== genre);
  return [...new Set(names)];
}

/** The year's top Bandcamp genres, most bought first. */
export function topGenres(buys: readonly WrappedItem[]): GenreCount[] {
  return counted(
    buys.flatMap((item) => (item.genre ? [item.genre] : [])),
    buys.length,
  );
}

export function yourSound({ input, buys }: WrappedContext): Scored<YourSoundSlide> {
  const genres = topGenres(buys).slice(0, TOP);
  const [top] = genres;
  if (!top) return hidden('your-sound', 'no-data');

  const subGenres = counted(buys.flatMap(subGenresOf), buys.length, MIN_SUB_BUYS)
    .filter((sub) => sub.share >= MIN_SUB_SHARE)
    .slice(0, TOP);

  const tagged = buys.filter((item) => (input.ownTags.get(item.itemKey)?.length ?? 0) > 0);
  const ownWords =
    tagged.length >= MIN_OWN_TAGGED
      ? counted(
          tagged.flatMap((item) => input.ownTags.get(item.itemKey) ?? []),
          tagged.length,
        )
          .slice(0, 3)
          .map(({ name }) => name)
      : [];

  // The most typical buy: the top genre, carrying the most of the top sub-genres.
  const topSubs = new Set(subGenres.map(({ name }) => name));
  const typical = buys
    .filter((item) => item.genre === top.name)
    .map((item) => ({ item, fit: subGenresOf(item).filter((name) => topSubs.has(name)).length }))
    .sort((a, b) => b.fit - a.fit)
    .map(({ item }) => item);

  return {
    kind: 'your-sound',
    genres,
    subGenres,
    lastYearTop: topGenres(buysIn(input.buys, input.year - 1))[0]?.name ?? null,
    ownWords,
    candidates: typical,
  };
}
