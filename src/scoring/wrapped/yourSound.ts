// Slide 8: your sound. Sub-genres from release tags lead, as shares of the year's tagged buys;
// Bandcamp's main genre is the subtitle; your own Crater tags get one line when you tagged enough
// (decisions §44, research §1c).

import type { GenreCount, YourSoundSlide } from '../../shared/wrapped';
import { buysIn, type WrappedContext } from './context';
import { subGenre } from './genreTags';
import { hidden, type Scored, type WrappedItem } from './types';

const TOP = 5;
/** A sub-genre shows only on this share of the year's tagged buys. */
const MIN_SUB_SHARE = 0.02;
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

/** The most-bought sub-genre, else the top genre: what a set of buys sounds like, in one name. */
export function topSound(buys: readonly WrappedItem[]): string | null {
  return (
    counted(buys.flatMap(subGenresOf), buys.length)[0]?.name ?? topGenres(buys)[0]?.name ?? null
  );
}

/** Last year's top sound, for "from X to Y". */
const lastYearTop = (input: WrappedContext['input']) =>
  topSound(buysIn(input.buys, input.year - 1));

export function yourSound({ input, buys }: WrappedContext): Scored<YourSoundSlide> {
  const genres = topGenres(buys).slice(0, TOP);
  const tagged = buys.filter((item) => subGenresOf(item).length > 0);
  const subGenres = counted(tagged.flatMap(subGenresOf), tagged.length)
    .filter((sub) => sub.share >= MIN_SUB_SHARE)
    .slice(0, TOP);
  if (subGenres.length === 0 && genres.length === 0) return hidden('your-sound', 'no-data');

  const ownTagged = buys.filter((item) => (input.ownTags.get(item.itemKey)?.length ?? 0) > 0);
  const ownWords =
    ownTagged.length >= MIN_OWN_TAGGED
      ? counted(
          ownTagged.flatMap((item) => input.ownTags.get(item.itemKey) ?? []),
          ownTagged.length,
        )
          .slice(0, 3)
          .map(({ name }) => name)
      : [];

  // The most typical buys: those carrying the most of the top sub-genres, the top genre's first.
  const topSubs = new Set(subGenres.map(({ name }) => name));
  const topGenre = genres[0]?.name;
  const typical = buys
    .map((item) => ({
      item,
      fit: subGenresOf(item).filter((name) => topSubs.has(name)).length,
      inGenre: item.genre === topGenre ? 1 : 0,
    }))
    .sort((a, b) => b.fit - a.fit || b.inGenre - a.inGenre)
    .map(({ item }) => item);

  return {
    kind: 'your-sound',
    genres,
    subGenres,
    coverage: { tagged: tagged.length, buys: buys.length },
    lastYearTop: lastYearTop(input),
    ownWords,
    candidates: typical,
  };
}
