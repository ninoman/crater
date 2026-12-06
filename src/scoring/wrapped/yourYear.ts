// Slide 11: the year as a month strip, then a card per quarter or season (research §1d).

import type { MonthCell, SeasonCard, YourYearSlide } from '../../shared/wrapped';
import { byRarity, ranked, tally, type WrappedContext } from './context';
import { longestWeekRun, monthOf } from './dates';
import { seasonOf } from './hemisphere';
import { type Candidate, hidden, type SlideDraft, type WrappedItem } from './types';
import { topGenres } from './yourSound';

/** Under this many buys in the year the season cards are skipped: the strip alone. */
export const MIN_SEASON_BUYS = 10;
/** A season needs this many buys to name a top genre. */
const MIN_GENRE_BUYS = 3;

export type SeasonDraft = Omit<SeasonCard, 'track' | 'covers'> & { candidates: Candidate[] };
export type YourYearDraft = Omit<SlideDraft<YourYearSlide>, 'seasons'> & { seasons: SeasonDraft[] };

/** Rarest, else the most-bought artist's, else the first: the season's standout buys, best first. */
function standouts(items: readonly WrappedItem[], context: WrappedContext): WrappedItem[] {
  const rare = items.filter((item) => item.supporterCount !== null).sort(byRarity);
  const artists = tally(
    items.flatMap((item) =>
      context.credits.artistsOf(item).map(({ key }): [string, number] => [key, item.addedAt]),
    ),
  );
  const [topArtist] = ranked(artists);
  const byTopArtist = items.filter((item) =>
    context.credits.artistsOf(item).some(({ key }) => key === topArtist),
  );
  return [...new Set([...rare, ...byTopArtist, ...items])];
}

function seasonCards(context: WrappedContext): SeasonDraft[] {
  const quarters = [0, 1, 2, 3].map((quarter) =>
    context.buys.filter((item) => Math.floor(monthOf(item.addedAt) / 3) === quarter),
  );
  const cards: SeasonDraft[] = [];
  quarters.forEach((items, quarter) => {
    const previous = cards.at(-1);
    // Two quiet seasons next to each other become one card.
    if (items.length === 0 && previous && previous.buys === 0) {
      previous.months = [previous.months[0], quarter * 3 + 2];
      previous.name = null;
      return;
    }
    const picks = standouts(items, context);
    cards.push({
      months: [quarter * 3, quarter * 3 + 2],
      name: seasonOf(quarter, context.input.timeZone),
      buys: items.length,
      topGenre: items.length >= MIN_GENRE_BUYS ? (topGenres(items)[0]?.name ?? null) : null,
      standout: picks[0] ? context.credits.release(picks[0]) : null,
      candidates: picks,
    });
  });
  return cards;
}

export function yourYear(context: WrappedContext): YourYearDraft | ReturnType<typeof hidden> {
  const { buys } = context;
  if (buys.length === 0) return hidden('your-year', 'no-data');
  const byMonth = Array.from({ length: 12 }, (_, month) =>
    buys.filter((item) => monthOf(item.addedAt) === month),
  );
  const months: MonthCell[] = byMonth.map((items) => ({
    buys: items.length,
    topGenre: topGenres(items)[0]?.name ?? null,
  }));
  const busiestMonth = months.reduce(
    (best, cell, month) => (cell.buys > (months[best]?.buys ?? 0) ? month : best),
    0,
  );
  return {
    kind: 'your-year',
    months,
    busiestMonth,
    longestWeekRun: longestWeekRun(buys.map((item) => item.addedAt)),
    seasons: buys.length >= MIN_SEASON_BUYS ? seasonCards(context) : [],
    candidates: standouts(byMonth[busiestMonth] ?? [], context),
  };
}
