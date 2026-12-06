// Placeholder summary with invented artists, for building the page before the worker sends real
// data. No artIds, so covers show their colour-field fallback, as when the art permission is declined.

import type { WrappedRelease, WrappedSummary } from '../shared/wrapped';

const release = (n: number, title: string, artist: string): WrappedRelease => ({
  itemKey: `a${n}`,
  title,
  artist,
  url: `https://example.bandcamp.com/album/${n}`,
  artId: null,
});

const nightFerry = release(1, 'Night Ferry Recordings', 'Okra Fen');
const saltwater = release(2, 'Saltwater Hymns', 'Halden Moor');
const lowTide = release(3, 'Low Tide Tapes', 'Vessel Club');
const copper = release(4, 'Copper Field', 'Ines Varga');
const dub = release(5, 'Dub for Empty Rooms', 'Kettle & Coil');
const glass = release(6, 'Glass Orchard', 'Mira Sol');

const eur = (amount: number) => ({ amount, currency: 'EUR' });

export const sampleSummary: WrappedSummary = {
  year: 2026,
  computedAt: Date.UTC(2026, 11, 6),
  final: false,
  eligible: true,
  slides: [
    {
      kind: 'year-in-records',
      hidden: false,
      track: [nightFerry],
      buys: { albums: 64, tracks: 150 },
      newArtists: 41,
      newLabels: 12,
      wishlistAdds: 188,
      lastYear: { albums: 51, tracks: 97 },
      firstBuy: saltwater,
    },
    {
      kind: 'backed',
      hidden: false,
      track: [copper],
      spent: eur(612),
      reached: eur(498),
      byCurrency: [{ spent: eur(612), reached: eur(498) }],
      giftCards: null,
      fridays: eur(144),
      artistsBacked: 163,
      labelsBacked: 38,
      mostBacked: { name: 'Hyperlocal Tapes', bandId: 11, buys: 9, reached: eur(71) },
      selfReleased: 74,
    },
    {
      kind: 'deepest-cut',
      hidden: false,
      track: [lowTide],
      release: lowTide,
      owners: 7,
      rareShare: 0.38,
    },
    {
      kind: 'early-supporter',
      hidden: false,
      track: [glass],
      picks: [
        { release: glass, position: 1, ownersNow: 212 },
        { release: dub, position: 3, ownersNow: 96 },
        { release: copper, position: 5, ownersNow: 431 },
      ],
      count: 17,
    },
    {
      kind: 'labels',
      hidden: false,
      track: [dub],
      labels: [
        { name: 'Hyperlocal Tapes', bandId: 11, buys: 9, reached: eur(71) },
        { name: 'Salt Marsh Records', bandId: 12, buys: 6, reached: eur(48) },
        { name: 'Dust & Signal', bandId: 13, buys: 5, reached: eur(39) },
        { name: 'Oxbow Editions', bandId: 14, buys: 4, reached: eur(30) },
      ],
    },
    {
      kind: 'top-artists',
      hidden: false,
      track: [nightFerry],
      artists: [
        { name: 'Okra Fen', bandId: 21, buys: 7, reached: eur(52) },
        { name: 'Halden Moor', bandId: 22, buys: 5, reached: eur(40) },
        { name: 'Vessel Club', bandId: 23, buys: 4, reached: eur(27) },
        { name: 'Ines Varga', bandId: 24, buys: 4, reached: eur(25) },
        { name: 'Kettle & Coil', bandId: 25, buys: 3, reached: eur(19) },
      ],
    },
    {
      kind: 'fridays',
      hidden: false,
      track: [saltwater],
      buys: { albums: 14, tracks: 9 },
      fridaysUsed: 5,
      fridays: 6,
      biggest: { date: '2026-03-06', buys: 8 },
    },
    {
      kind: 'your-sound',
      hidden: false,
      track: [glass],
      genres: [
        { name: 'Electronic', buys: 88, share: 0.41 },
        { name: 'Ambient', buys: 47, share: 0.22 },
        { name: 'Jazz', buys: 30, share: 0.14 },
        { name: 'Experimental', buys: 21, share: 0.1 },
        { name: 'Folk', buys: 13, share: 0.06 },
      ],
      subGenres: [
        { name: 'dub techno', buys: 31, share: 0.14 },
        { name: 'field recordings', buys: 18, share: 0.08 },
        { name: 'spiritual jazz', buys: 12, share: 0.06 },
      ],
      lastYearTop: 'Ambient',
      ownWords: [],
    },
    {
      kind: 'crate-mate',
      hidden: false,
      track: [copper],
      fan: {
        fanId: 1,
        name: 'Mira K.',
        username: 'mirak',
        url: 'https://bandcamp.com/mirak',
        imageId: null,
      },
      shared: 38,
    },
    {
      kind: 'found-through-crater',
      hidden: false,
      track: [dub],
      bought: 29,
      wishlisted: 74,
      previewed: 1382,
    },
    {
      kind: 'your-year',
      hidden: false,
      track: [lowTide],
      months: [12, 9, 31, 14, 16, 8, 6, 11, 19, 22, 27, 39].map((buys, n) => ({
        buys,
        topGenre: n % 3 === 0 ? 'Ambient' : 'Electronic',
      })),
      busiestMonth: 11,
      longestWeekRun: 9,
      seasons: [
        {
          months: [0, 2],
          name: null,
          buys: 52,
          topGenre: 'Electronic',
          standout: lowTide,
          track: [lowTide],
        },
        {
          months: [3, 5],
          name: null,
          buys: 38,
          topGenre: 'Ambient',
          standout: glass,
          track: [glass],
        },
        {
          months: [6, 8],
          name: null,
          buys: 36,
          topGenre: 'Jazz',
          standout: copper,
          track: [copper],
        },
        {
          months: [9, 11],
          name: null,
          buys: 88,
          topGenre: 'Electronic',
          standout: dub,
          track: [dub],
        },
      ],
    },
    {
      kind: 'crowd',
      hidden: false,
      track: [saltwater],
      fans: 18_430,
      collections: 9_212,
      crateMates: 40,
    },
    {
      kind: 'follows',
      hidden: false,
      track: [nightFerry],
      newFollows: 57,
      topCities: [
        { name: 'Berlin', follows: 18 },
        { name: 'London', follows: 14 },
        { name: 'Tokyo', follows: 9 },
      ],
      topCountries: [
        { name: 'Germany', code: 'DE', follows: 31 },
        { name: 'United Kingdom', code: 'GB', follows: 27 },
        { name: 'Japan', code: 'JP', follows: 15 },
      ],
      countries: 23,
      somewhere: 11,
    },
    {
      kind: 'wishlist',
      hidden: false,
      track: [copper],
      adds: 188,
      longestWaiting: { release: copper, since: Date.UTC(2023, 2, 14) },
      fromFollows: 26,
    },
    { kind: 'digger-type', hidden: false, track: [nightFerry], type: 'deep-digger', share: 0.62 },
  ],
};
