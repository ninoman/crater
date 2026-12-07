// The Crater Wrapped contract (decisions §44): one summary of your Bandcamp year, a slide each.
// The worker computes it (scoring/wrapped) and the Wrapped page plays it. Plain data, no I/O.

import type { ItemKey } from '../bandcamp';

/** A release a slide names or plays: enough to show its cover, link it and preview it. */
export interface WrappedRelease {
  itemKey: ItemKey;
  title: string;
  /** The credited artist (bandcamp/creditedArtists), not always Bandcamp's artist line. */
  artist: string;
  /** The release or track page; the preview player reads its streams and featured track. */
  url: string;
  artId: number | null;
}

/**
 * What a slide plays, best first. The page plays the first one that streams; when none does, or
 * the list is empty, the previous slide's track keeps going. No release leads two slides, except
 * the closer's reprise.
 */
export type WrappedTrack = WrappedRelease[];

/** An amount in one currency, in major units (12.5 = €12.50). */
export interface Money {
  amount: number;
  currency: string;
}

/** A count of buys split the way the copy says it: "273 tracks and 30 releases". */
export interface BuyCount {
  albums: number;
  tracks: number;
}

/** Someone you backed: an artist or a label, with their own band account when known. */
export interface Backed {
  name: string;
  bandId: number | null;
  /** Full releases (albums, EPs) bought from them this year. */
  releases: number;
  /** Single tracks bought from them this year. */
  tracks: number;
  /** About how much of what you paid them reached them; null without purchase data. */
  reached: Money | null;
  /** What you bought from them this year, most recent first, at most 3. */
  covers: WrappedRelease[];
}

/** Why a slide sits out: no data at all (e.g. no Friday buys), or too little to say much. */
export type HiddenReason = 'no-data' | 'too-few';

export type SlideKind =
  | 'year-in-records'
  | 'backed'
  | 'deepest-cut'
  | 'early-supporter'
  | 'labels'
  | 'top-artists'
  | 'fridays'
  | 'your-sound'
  | 'crate-mate'
  | 'found-through-crater'
  | 'your-year'
  | 'crowd'
  | 'follows'
  | 'wishlist'
  | 'digger-type';

export interface HiddenSlide {
  kind: SlideKind;
  hidden: true;
  reason: HiddenReason;
}

/** Most covers a slide or an entry carries. */
export const MAX_COVERS = 5;

interface Shown<K extends SlideKind> {
  kind: K;
  hidden: false;
  track: WrappedTrack;
  /**
   * The covers this slide shows, best first, at most MAX_COVERS and one per release. Unlike
   * tracks, a release may show on several slides. Empty when there's nothing to show.
   */
  covers: WrappedRelease[];
}

/** 1. The opener: what you bought, and how it compares with last year. */
export interface YearInRecordsSlide extends Shown<'year-in-records'> {
  buys: BuyCount;
  /** Artists and labels you bought from for the first time ever. */
  newArtists: number;
  newLabels: number;
  wishlistAdds: number;
  /** Null when you bought nothing the year before. */
  lastYear: BuyCount | null;
  firstBuy: WrappedRelease;
}

/** 2. What you spent and about how much reached the artists and labels. Amounts are estimates. */
export interface BackedSlide extends Shown<'backed'> {
  /** In your most-used currency, others converted at a yearly rate: always "about". */
  spent: Money;
  reached: Money;
  /** Each currency's own sums, for the detail view. */
  byCurrency: { spent: Money; reached: Money }[];
  /** Gift cards: money spent, but not on a release, so outside every other figure. */
  giftCards: Money | null;
  /** Spent on Bandcamp Fridays; null when none. */
  fridays: Money | null;
  artistsBacked: number;
  labelsBacked: number;
  /** Who got the most from you, by amount. */
  mostBacked: Backed;
  /** Artists you backed with no label behind them that we can see ("release on their own"). */
  selfReleased: number;
}

/** 3. Your rarest buy, by Bandcamp's owner count today. */
export interface DeepestCutSlide extends Shown<'deepest-cut'> {
  release: WrappedRelease;
  /** "one of N owners", today's count. */
  owners: number;
  /** Share (0–1) of this year's buys with an owner count under 50. */
  rareShare: number;
}

export interface EarlyPick {
  release: WrappedRelease;
  /** Your place among the buyers Crater knows of: 1 is the first. */
  position: number;
  ownersNow: number;
}

/** 4. Releases where you were among the first buyers Crater knows of. */
export interface EarlySupporterSlide extends Shown<'early-supporter'> {
  /** Earliest position first, at most 3. */
  picks: EarlyPick[];
  /** How many of this year's buys you were an early buyer of. */
  count: number;
}

/** 5. The labels you backed most. */
export interface LabelsSlide extends Shown<'labels'> {
  /** Most releases first, then tracks; at most 5. */
  labels: Backed[];
}

/** 6. The artists you bought most, with label releases credited to the real artist. */
export interface TopArtistsSlide extends Shown<'top-artists'> {
  /** Most buys first, at most 5. */
  artists: Backed[];
}

/** 7. Buys on Bandcamp Fridays. Hidden when there were none (decisions §44). */
export interface FridaysSlide extends Shown<'fridays'> {
  buys: BuyCount;
  /** Fridays you bought something on, of `fridays` that year. */
  fridaysUsed: number;
  fridays: number;
  /** The Friday with the most buys: its date as YYYY-MM-DD. */
  biggest: { date: string; buys: number };
}

export interface GenreCount {
  name: string;
  buys: number;
  /** Share (0–1) of this year's buys. */
  share: number;
}

/** 8. Your top genres, from Bandcamp's own genre and tags. */
export interface YourSoundSlide extends Shown<'your-sound'> {
  /** Bandcamp's main genres, at most 5, as shares of all the year's buys. The first is the subtitle. */
  genres: GenreCount[];
  /**
   * The main bars: release tags through the allow-list, at most 5, each at least 2 % of the year's
   * tagged buys. `share` is of `coverage.tagged`. Empty when no buy has a known sub-genre.
   */
  subGenres: GenreCount[];
  /** "From `tagged` of your `buys` buys": how many of the year's buys carry a sub-genre. */
  coverage: { tagged: number; buys: number };
  /** Last year's top sub-genre (else top genre), for "from X to Y"; null when unknown. */
  lastYearTop: string | null;
  /** Your own Crater tags, shown only with enough of the year tagged. */
  ownWords: string[];
}

/** A fan as every slide shows them: display name, then @username. */
export interface WrappedFan {
  fanId: number;
  /** Their display name; their username when they set none. */
  name: string;
  username: string;
  url: string;
  imageId: number | null;
}

/** 9. The fan whose buying tracked yours most this year. */
export interface CrateMateSlide extends Shown<'crate-mate'> {
  fan: WrappedFan;
  /** Releases you both bought this year; `covers` shows up to 5 of them, rarest first. */
  shared: number;
  /** The next few shared releases after `covers`, for the background, so none repeats the crate. */
  moreShared: WrappedRelease[];
}

/** 10. Releases you previewed in Crater before buying or wishlisting them. */
export interface FoundThroughCraterSlide extends Shown<'found-through-crater'> {
  bought: number;
  wishlisted: number;
  /** Releases heard in Crater's player this year. */
  previewed: number;
}

export interface MonthCell {
  buys: number;
  /** The month's top sub-genre, else its top genre; null without buys or genres. */
  topGenre: string | null;
}

/** Hemisphere-neutral by default: names appear only when the time zone places you. */
export type SeasonName = 'winter' | 'spring' | 'summer' | 'autumn';

export interface SeasonCard {
  /** Months covered, 0-based and inclusive: [0, 2] is Jan–Mar. Two quiet seasons merge. */
  months: [number, number];
  name: SeasonName | null;
  buys: number;
  /** Top sub-genre, else top genre; null with fewer than 3 buys. */
  topGenre: string | null;
  /** The rarest buy, else the most-bought artist's, else the first. Null when quiet. */
  standout: WrappedRelease | null;
  track: WrappedTrack;
  /** The season's buys to show, standout first, at most MAX_COVERS. */
  covers: WrappedRelease[];
}

/** 11. The year by month, then by season. */
export interface YourYearSlide extends Shown<'your-year'> {
  /** Twelve cells, January first. */
  months: MonthCell[];
  /** 0-based. */
  busiestMonth: number;
  /** Longest run of calendar weeks with a buy. */
  longestWeekRun: number;
  /** Empty with under 10 buys: the strip alone. */
  seasons: SeasonCard[];
}

/** 12. The size of your Crater database: lifetime counts, not this year's. */
export interface CrowdSlide extends Shown<'crowd'> {
  fans: number;
  collections: number;
  crateMates: number;
  /** A sample of your crate mates, most in step first, at most 8. `covers`: buys they share. */
  faces: WrappedFan[];
}

export interface PlaceCount {
  name: string;
  follows: number;
}

/** 13. Where the artists and labels you follow are. */
export interface FollowsSlide extends Shown<'follows'> {
  /** Fans, artists and labels you followed this year. */
  newFollows: number;
  /** Among this year's new artist and label follows with a location; at most 3 each. */
  topCities: PlaceCount[];
  /** Country names in English, at most 3, with ISO 3166 codes for flags. */
  topCountries: (PlaceCount & { code: string })[];
  countries: number;
  /** Follows whose location couldn't be placed: the footnote. */
  somewhere: number;
}

/** 14. Your wishlist this year, and the wish waiting longest. */
export interface WishlistSlide extends Shown<'wishlist'> {
  adds: number;
  /** Null when the wishlist is empty. */
  longestWaiting: { release: WrappedRelease; since: number } | null;
  /** New releases from your follows that you wishlisted this year. */
  fromFollows: number;
}

export type DiggerType =
  | 'deep-digger'
  | 'label-loyalist'
  | 'friday-hunter'
  | 'early-bird'
  | 'omnivore'
  | 'collector';

/** 15. The closer: an archetype from your own numbers, with the number that earned it. */
export interface DiggerTypeSlide extends Shown<'digger-type'> {
  type: DiggerType;
  /** The share (0–1) that decided it, for "62 % of your buys had under 50 owners"; 0 for collector. */
  share: number;
}

export type ShownSlide =
  | YearInRecordsSlide
  | BackedSlide
  | DeepestCutSlide
  | EarlySupporterSlide
  | LabelsSlide
  | TopArtistsSlide
  | FridaysSlide
  | YourSoundSlide
  | CrateMateSlide
  | FoundThroughCraterSlide
  | YourYearSlide
  | CrowdSlide
  | FollowsSlide
  | WishlistSlide
  | DiggerTypeSlide;

/** Narrow on `hidden` first, then on `kind`. */
export type WrappedSlide = ShownSlide | HiddenSlide;

export interface WrappedSummary {
  year: number;
  computedAt: number;
  /** Frozen after 31 December; before that it counts live. */
  final: boolean;
  /** Enough buys this year for a recap (at least 10). */
  eligible: boolean;
  /** All 15, in story order. */
  slides: WrappedSlide[];
}
