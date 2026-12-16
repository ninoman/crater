// What the Artist and Label tabs ask for and get back (decisions §60).

import {
  type BandCatalog,
  type BandSearchHit,
  type CatalogRelease,
  type ItemKey,
  parseItemKey,
} from '../bandcamp';
import type { HideScopes } from './hide';

/** What to find out about a release the sidebar shows. Everything the job needs, so it reads no page. */
export interface CatalogWant {
  kind: 'artist' | 'label';
  /** The release's artist line. */
  artist: string;
  /** The account selling the release. */
  sellerId: number;
  /** Its origin when it's on bandcamp.com; null for a custom domain, whose `/music` can't be read. */
  sellerOrigin: string | null;
  /** The release's label when sold from an artist's account (`labelId` on the stored item). */
  labelId: number | null;
}

/** The next read a catalogue is waiting for, for the loading line ("Finding X on Bandcamp…"). */
export type CatalogStep =
  | { kind: 'bands'; text: string }
  | { kind: 'albums'; text: string }
  /** `origin` null: where the account lives isn't known yet. */
  | { kind: 'band'; bandId: number; origin: string | null }
  /** `band_details` for the release dates an account's `/music` lacks. */
  | { kind: 'dates'; bandId: number };

/** Every release by the artist we can tie to them, across accounts. The release itself is still in it. */
export interface ArtistCatalog {
  kind: 'artist';
  artist: string;
  /** Proven releases: the artist's own accounts, the current seller's, and unambiguous search hits. */
  releases: CatalogRelease[];
  /**
   * Album-search hits under the artist's exact name that nothing ties to them, because several
   * accounts share the name. Only worth showing when this release's buyers own them (decisions §60).
   */
  unproven: CatalogRelease[];
  /** Several Bandcamp accounts share the artist's name: show the notice. */
  ambiguous: boolean;
  /** Accounts known to be the artist's own; a release sold by any other is "on <label>". */
  trustedBandIds: number[];
  /** The accounts' /music pages in their own order, merged by position: Latest's fallback. */
  pageOrder: ItemKey[];
  /** Release dates by item, across the accounts read. */
  dates: Record<ItemKey, number>;
}

/** The label's whole catalogue, all artists. `label` is null when the release has no label. */
export interface LabelCatalog {
  kind: 'label';
  label: { bandId: number; name: string; url: string } | null;
  releases: CatalogRelease[];
  /** False for a custom-domain label read from `band_details`: rows open through `tralbum_details`. */
  hasUrls: boolean;
  /** The label's /music order: Latest's fallback. */
  pageOrder: ItemKey[];
  dates: Record<ItemKey, number>;
}

export type CatalogPlan =
  | { state: 'pending'; step: CatalogStep }
  | { state: 'ready'; catalog: ArtistCatalog | LabelCatalog };

/**
 * One read of Bandcamp kept for the Artist and Label tabs, by source: `band:<id>`,
 * `search:band:<name>` or `search:album:<name>` (decisions §60). A cache: not in backups, and
 * the daily forget drops what's 30 days old.
 */
export type CatalogRecord = { source: string; readAt: number } & (
  | {
      kind: 'band';
      /** `/music` has URLs; `band_details` (custom domains) has none. */
      via: 'music' | 'details';
      catalog: BandCatalog;
      /** Release dates by item, from `band_details`; absent until read. */
      dates?: Record<ItemKey, number>;
      /** Its `/music` isn't a catalogue (it can redirect to a release): stay with `band_details`. */
      noMusic?: true;
    }
  /**
   * The read `via` failed with an unexpected answer (decisions §62). After `/music`, the account
   * is read through `band_details`; after that, an account the tab can do without is skipped.
   */
  | { kind: 'unreadable'; via: 'music' | 'details' }
  | { kind: 'bands'; hits: BandSearchHit[] }
  | { kind: 'albums'; releases: CatalogRelease[] }
);

/** Why a catalogue row sits where it does (decisions §60 tiers). */
export type CatalogReason =
  | { kind: 'bought'; owners: number; crateMates: number }
  | { kind: 'owners'; owners: number }
  | { kind: 'unscanned' };

export interface CatalogRow {
  matchKey: ItemKey;
  title: string;
  artist: string;
  label: string | null;
  url: string;
  coverUrl: string | null;
  reason: CatalogReason;
  /** The selling account's host when it isn't the artist's own, for the "on Mord" badge. */
  soldOn: string | null;
  /** In your collection: kept, with a badge, since "what am I missing" is the point. */
  owned: boolean;
  heard: boolean;
  hide: HideScopes;
  /** Place in the catalogue's `pageOrder`; null for a search-only release. */
  pageRank: number | null;
  /** From the account's band_details; null when it lists no date. */
  releasedAt: number | null;
}

/** What the Artist or Label tab shows for a release. */
export type CatalogResult = { kind: CatalogWant['kind']; releaseKey: ItemKey } & CatalogState;

type CatalogState =
  /** The tab doesn't apply: a VA page, or a release on no label. */
  | { state: 'none' }
  /** Still reading. `queued` false: the read stopped (scanner paused, or it failed). */
  | { state: 'reading'; step: CatalogStep; queued: boolean }
  | {
      state: 'ready';
      /** The artist's or the label's name, for headings and the empty state. */
      name: string;
      /** Several artists share the name: show the notice. */
      ambiguous: boolean;
      rows: CatalogRow[];
    };

type Dated = Pick<CatalogRow, 'matchKey' | 'releasedAt' | 'pageRank'>;

/**
 * Newest release date first; undated ones last, in Bandcamp page order, then search-only ones by
 * newest upload (decisions §62). Latest's order, and Best match's within a tier.
 */
export function newestFirst(a: Dated, b: Dated): number {
  return (
    (b.releasedAt ?? Number.NEGATIVE_INFINITY) - (a.releasedAt ?? Number.NEGATIVE_INFINITY) ||
    (a.pageRank ?? Number.POSITIVE_INFINITY) - (b.pageRank ?? Number.POSITIVE_INFINITY) ||
    parseItemKey(b.matchKey).tralbumId - parseItemKey(a.matchKey).tralbumId
  );
}
