import { DAY_MS } from './time';
// The ways into Crater Wrapped (decisions §44): the season, and when each
// promotion shows. Pure rules over plain data; storage lives in wrappedStore.ts.

/** The sidebar callout's gap after Not now, as for the comeback nudge (decisions §30). */
export const CALLOUT_GAP_MS = 3 * DAY_MS;
/** The callout shows on at most this many pages in a season. */
export const CALLOUT_MAX_SHOWS = 3;

/** The extension page the story plays on, built by its own entry in vite.config.ts. */
export const WRAPPED_PAGE = 'src/wrapped/index.html';

export interface WrappedSeason {
  /** The year the story is about. */
  year: number;
  /** From 1 January the year is over and the story is its final version. */
  final: boolean;
}

/**
 * Wrapped is in season from December, when it ships, through 31 January; outside it every way in
 * disappears (decisions §44). Local time, so it turns over at the user's own midnight.
 */
export function wrappedSeason(now: Date): WrappedSeason | null {
  const month = now.getMonth();
  if (month === 11) return { year: now.getFullYear(), final: false };
  if (month === 0) return { year: now.getFullYear() - 1, final: true };
  return null;
}

/** The year Wrapped is about: the season's, or outside it the calendar one. */
export function wrappedYear(now: Date): number {
  return wrappedSeason(now)?.year ?? now.getFullYear();
}

/** What Crater remembers about one season's promotion. */
export interface WrappedPromo {
  year: number;
  /** When the story was first opened. From then on nothing promotes it. */
  viewedAt: number | null;
  /** Pages the sidebar callout has shown on. */
  calloutShows: number;
  calloutNotNowAt: number | null;
}

export function freshPromo(year: number): WrappedPromo {
  return { year, viewedAt: null, calloutShows: 0, calloutNotNowAt: null };
}

/** The stored promo when it is this season's; a past season's counts start over. */
export function promoFor(stored: WrappedPromo | null, year: number): WrappedPromo {
  return stored?.year === year ? stored : freshPromo(year);
}

export function shouldShowCallout(promo: WrappedPromo, now: number): boolean {
  if (promo.viewedAt !== null || promo.calloutShows >= CALLOUT_MAX_SHOWS) return false;
  return promo.calloutNotNowAt === null || now - promo.calloutNotNowAt >= CALLOUT_GAP_MS;
}
