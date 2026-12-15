// What the Artist and Label tabs ask for and get back (decisions §60).

import type { BandCatalog, BandSearchHit, CatalogRelease } from '../bandcamp';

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
  | { kind: 'band'; bandId: number; origin: string | null };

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
}

/** The label's whole catalogue, all artists. `label` is null when the release has no label. */
export interface LabelCatalog {
  kind: 'label';
  label: { bandId: number; name: string; url: string } | null;
  releases: CatalogRelease[];
  /** False for a custom-domain label read from `band_details`: rows open through `tralbum_details`. */
  hasUrls: boolean;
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
    }
  | { kind: 'bands'; hits: BandSearchHit[] }
  | { kind: 'albums'; releases: CatalogRelease[] }
);
