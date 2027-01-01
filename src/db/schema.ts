// IndexedDB schema, owned by the service worker. Settings live in chrome.storage, not here.

import Dexie, { type EntityTable, type Table, type Transaction } from 'dexie';
import { type CollectionOrderEntry, isCompilation, type ItemKey, type Purchase } from '../bandcamp';
import type { Bpm } from '../shared/bpm';
import type { CatalogRecord, CatalogWant } from '../shared/catalog';
import type { HeardSource, HeardTracks } from '../shared/heard';
import type { ListActionSource } from '../shared/listActionSource';
import { buildMatchIndex } from './matchIndex';
import { readItem, storeItem } from './storage';

export interface ItemRecord {
  itemKey: ItemKey;
  albumKey: ItemKey | null;
  title: string;
  artist: string;
  /** Selling account: the artist's own, or a label's (decisions §3.3). */
  bandId: number;
  /** Set when the release is on a label but sold from the artist's account. From collection pages. */
  label: string | null;
  labelId: number | null;
  url: string;
  artId: number | null;
  /** Only known once the release page itself has been parsed. */
  tags: string[];
  /** also_collected_count + 1 (decisions §3.2). */
  supporterCount: number | null;
  /** A compilation: scorers ignore or down-weight it (decisions §17). */
  compilation: boolean;
  /**
   * Bandcamp's main genre id (bandcamp/genres.ts), from collection pages. Null or absent when
   * unknown: the artist set none, or only a release page was read.
   */
  genreId?: number | null;
  /** Its release page was read, so `tags` are Bandcamp's, even when empty (decisions §44). */
  tagsRead?: true;
  /** ms since epoch, from a response we read anyway; absent or null when unknown (decisions §61). */
  releaseDate?: number | null;
}

/** Everything about an item but its URL: what scoring reads, without looking up its band. */
export type ItemFields = Omit<ItemRecord, 'url'>;

/**
 * An item as `items` stores it (decisions §19): the URL split into its band's host and a slug,
 * and default values left out. Repos turn it back into an ItemRecord (itemStore.ts). Rows from
 * before v12 still have `url` and every field, and read the same way.
 */
export interface StoredItem {
  itemKey: ItemKey;
  title: string;
  artist: string;
  bandId: number;
  /** The path segment after /album/ or /track/. */
  slug?: string;
  /** Set when this item's host isn't its band's default. */
  host?: string;
  /** The whole URL, only when it doesn't split into host and slug. */
  url?: string;
  albumKey?: ItemKey | null;
  label?: string | null;
  labelId?: number | null;
  artId?: number | null;
  supporterCount?: number | null;
  tags?: string[];
  compilation?: boolean;
  genreId?: number | null;
  tagsRead?: true;
  releaseDate?: number | null;
}

/**
 * The hosts a band's releases have been seen under: subdomains without `.bandcamp.com`, custom
 * domains whole. The first is the default; items under another one name it (decisions §19).
 */
export interface BandRecord {
  bandId: number;
  hosts: string[];
}

/**
 * `quick`: only the 100 items around their purchase of a release were read (decisions §12). Also
 * bought uses them; crate mates wait for the full scan, which is still queued.
 */
export type FanStatus = 'queued' | 'quick' | 'partial' | 'done' | 'private' | 'error';

export interface FanRecord {
  fanId: number;
  username: string;
  name: string;
  imageId: number | null;
  /** Unknown until the last collection page, since scans skip the profile page. */
  collectionSize: number | null;
  scannedItems: number;
  collectionFetchedAt: number | null;
  status: FanStatus;
  /** Last time a supporter list or a scan showed this fan. Long-unseen fans are forgotten. */
  lastSeenAt: number;
  /** `collection_data.item_count` from their profile page (pass 1, decisions §12). */
  itemCount?: number;
  /**
   * Bandcamp's "N items in common" with you, from their profile page read signed in.
   * Null when the page was read logged out.
   */
  inCommon?: number | null;
  /** When the profile page was last read. */
  profiledAt?: number;
}

export interface OwnershipRecord {
  fanId: number;
  itemKey: ItemKey;
  /** albumKey ?? itemKey: what overlap is computed on (decisions §3.8). */
  matchKey: ItemKey;
  source: 'collection' | 'wishlist';
  addedAt: number | null;
}

/**
 * Every ownership row of one fan, packed into aligned lists (decisions §27). One record per fan
 * instead of a row per item, with its primary key and index entries. Keys are numbers
 * (keyToNumber), in itemKey order: the order `ownership` rows always came in.
 */
export interface FanOwnershipRecord {
  fanId: number;
  itemIds: Float64Array;
  matchIds: Float64Array;
  /** Purchase or wishlist time in ms; NaN when unknown. */
  addedAt: Float64Array;
  /** The itemIds on their wishlist rather than in their collection. Left out when none. */
  wishlistIds?: Float64Array;
}

/**
 * Who has a matchKey in their collection, and through which item: what the `ownership.matchKey`
 * index answered (decisions §27). Derived from `fanOwnership` and kept in step with it. Aligned
 * lists in `[fanId+itemKey]` order, as that index returned them.
 */
export interface MatchOwnershipRecord {
  /** keyToNumber(matchKey) */
  matchId: number;
  fanIds: Float64Array;
  itemIds: Float64Array;
}

/**
 * A fan's distinct collection matchKeys, kept in step with their `ownership` rows. Scoring reads
 * these compact lists instead of every ownership row (decisions §6). All lists hold keys as
 * numbers (keyToNumber), sorted ascending.
 */
export interface FanMatchesRecord {
  fanId: number;
  matchIds: Float64Array;
  /**
   * Tracks they own that belong to an album. Crate mate overlap needs them: two fans holding only
   * different tracks of one album don't match (decisions §7).
   */
  trackIds: Float64Array;
  /** The matchIds they hold only through tracks, not the album itself. */
  partialIds: Float64Array;
  /** Newest purchase time (ms) under each of `matchIds`, in the same order. 0 when unknown. */
  matchTimes: Float64Array;
}

/** How many fans' collections hold a matchKey: the base rate for lift (decisions §6). */
export interface MatchOwnersRecord {
  /** keyToNumber(matchKey) */
  matchId: number;
  owners: number;
}

/**
 * Something you hid from recommendations (decisions §22), keyed by `[kind+key]`. A release is
 * keyed by matchKey, so it hides tracks of it too. An artist or a label by its band account id,
 * with the name it had when hidden, for the Hidden list.
 */
export type HideRecord =
  | { kind: 'release'; key: ItemKey; hiddenAt: number }
  | { kind: 'band' | 'label'; key: number; name: string; hiddenAt: number };

/** A hidden release as stored up to v13, keyed by matchKey alone. */
export interface HiddenV13 {
  matchKey: ItemKey;
  hiddenAt: number;
}

/** A release you've heard (decisions §22). Keyed by matchKey, like hides. */
export interface HeardRecord {
  matchKey: ItemKey;
  heardAt: number;
  source: HeardSource;
}

/** Tracks heard of a release not yet heard in full (decisions §22). Keyed by matchKey. */
export interface HeardTracksRecord extends HeardTracks {
  matchKey: ItemKey;
}

export interface ReleaseSupportersRecord {
  itemKey: ItemKey;
  /** In page order: most recent first, capped by SUPPORTERS_PER_RELEASE. */
  fanIds: number[];
  fetchedAt: number;
}

/**
 * Your collection in Bandcamp's order, which you set by dragging cards on your fan page
 * (decisions §29). Subscriptions are in it too, so a reorder can send every entry back.
 */
export interface CollectionOrderRecord {
  fanId: number;
  entries: CollectionOrderEntry[];
  /** Your hidden items and gifts given, in Bandcamp's order; absent before a sync reads them (§35). */
  hidden?: CollectionOrderEntry[];
  giftsGiven?: CollectionOrderEntry[];
}

/** The logged-in user. Owned and wishlisted items are their rows in `ownership`. */
export interface MeRecord {
  id: 'self';
  fanId: number;
  username: string;
  syncedAt: number | null;
  /**
   * A full sync has run since items kept their genre (decisions §44). Absent: the next sync reads
   * your collection and wishlist in full, which fills in the genres of what you already have.
   */
  genresRead?: true;
  /**
   * Your Purchases were read to the end at least once (decisions §52). Absent, as after importing
   * a backup that has none: the next sync reads them in full, and Wrapped waits for it.
   */
  purchasesRead?: true;
}

export interface CrateMateRecord {
  fanId: number;
  overlap: number;
  jaccard: number;
  score: number;
  labelCluster: boolean;
  /** In step with your recent buying (decisions §11). Null when either of you bought too little lately. */
  lately: number | null;
  /** `lately` as it stood a year ago, for the trend. */
  yearAgo: number | null;
  /** Releases you both bought within the last year. */
  latelyOverlap: number;
  computedAt: number;
}

/** Where a release job carries on paging supporters. A null token means that list is done. */
export interface ReleaseCursor {
  thumbsToken: string | null;
  reviewsToken: string | null;
  /** Supporters saved so far, checked against SUPPORTERS_PER_RELEASE. */
  collected: number;
}

/**
 * Where a fan job carries on (decisions §12). No cursor yet: the profile page (pass 1) is next.
 * `quick`: one collection page around when they bought the release. `full`: paging the whole
 * collection. `latest`: a top lately crate mate's purchases since `since`, newest first (decisions
 * §11); a null token starts from the top.
 */
export type FanCursor =
  | { stage: 'quick' }
  | { stage: 'full'; token: string; scanned: number }
  | { stage: 'latest'; since: number; token: string | null; added: number };

interface JobBase {
  id?: number;
  /** Lower runs first. */
  priority: number;
  /**
   * Lower runs first among jobs with the same priority and place in line (`nextAttemptAt`):
   * how a release's supporters are ordered by expected overlap (decisions §12).
   */
  rank: number;
  /** Failed runs so far, for errors that aren't Bandcamp's fault (see scanner/outcome.ts). */
  attempts: number;
  nextAttemptAt: number;
  /** The stack whose read queued it (decisions §36): capped, and kept when a tab closes. */
  stack?: number;
}

/** Fetches a release page, then pages its supporters. One request per run. */
export interface ReleaseJob extends JobBase {
  kind: 'release';
  target: ItemKey;
  url: string;
  cursor: ReleaseCursor | null;
}

/** Pages one fan's collection. One request per run. */
export interface FanJob extends JobBase {
  kind: 'fan';
  /** The fanId, as a string so `[kind+target]` stays one key type. */
  target: `${number}`;
  /** The release whose supporter list queued them. Its purchase anchors the quick read. */
  via: ItemKey | null;
  cursor: FanCursor | null;
  /**
   * A waiting job a stack took over (decisions §36): its old priority, where the full scan goes
   * back to after the stack's quick read.
   */
  resumeAt?: number;
}

/**
 * Reads one followed band's releases (decisions §23). `details`: the releases whose URL is
 * still to be read, one request each, in order.
 */
export interface FollowReleasesJob extends JobBase {
  kind: 'followReleases';
  /** The band_id, as a string like a fan job's target. */
  target: `${number}`;
  cursor: { stage: 'details'; pending: ItemKey[] } | null;
}

/**
 * Reads what the want needs, one request per run (decisions §60). Progress lives in the
 * `catalogs` cache, which each run re-plans from, so the cursor only marks a started job.
 */
export interface CatalogJob extends JobBase {
  kind: 'catalog';
  /** `artist:<itemKey>` or `label:<itemKey>` of the release being viewed. */
  target: `${CatalogWant['kind']}:${ItemKey}`;
  want: CatalogWant;
  cursor: { reads: number } | null;
}

export type QueueJob = ReleaseJob | FanJob | FollowReleasesJob | CatalogJob;
export type JobKind = QueueJob['kind'];

/** Bandcamp has no label flag: artists and labels are both band accounts (decisions §8). */
export type FollowKind = 'fan' | 'band';
export type FollowingKey = [kind: FollowKind, id: number];

/** An account you follow, from your own sync. Taggable, like wishlist items (decisions §8, §14). */
export interface FollowingRecord {
  kind: FollowKind;
  /** fan_id or band_id. */
  id: number;
  name: string;
  /** A fan's profile, or a band's subdomain or custom domain. */
  url: string;
  imageId: number | null;
  location: string | null;
  followedAt: number;
  tagIds: number[];
  /** Unfollowed on the tab since the last sync. Keeps its tags until a full sync deletes it. */
  unfollowed: boolean;
}

/** Your tags on an item in your wishlist, keyed apart from `items`, which scans rewrite (§14). */
export interface ItemTagsRecord {
  itemKey: ItemKey;
  tagIds: number[];
}

export interface TagRecord {
  /** Auto-incremented, so optional only when adding. */
  id: number;
  name: string;
  /** The trimmed, lowercased name. Unique, so "Ambient" and "ambient " are one tag. */
  nameKey: string;
}

/** Which picks a stack ranks by (decisions §36). */
export type StackMode = 'common-ground' | 'lately';

interface StackBase {
  id: number;
  mode: StackMode;
  /** Picks hidden in this stack only. */
  muted: ItemKey[];
  /** Last time the stack was shown. Own stacks unopened for 30 days sink in the picker. */
  openedAt: number;
  updatedAt: number;
}

/**
 * A set of releases (decisions §36): one you made, or one linked to a tag, whose releases and
 * name come from the tag. A tag has at most one row (`&tagId`).
 */
export type StackRecord =
  | (StackBase & { kind: 'own'; name: string; items: ItemKey[] })
  | (StackBase & { kind: 'tag'; tagId: number });

/**
 * A release of a band account you follow (decisions §23). The same release can be listed under
 * two accounts you follow, an artist and their label, so it's keyed by both.
 */
export interface BandReleaseRecord {
  /** The followed account whose discography lists it. */
  bandId: number;
  itemKey: ItemKey;
  /** The account selling it: `bandId` itself, or one of a label's artists. */
  sellerId: number;
  title: string;
  artist: string;
  artId: number | null;
  releasedAt: number | null;
  /** When a read of the band first listed it. */
  firstSeenAt: number;
  /** Listed by the band's first read, so it's back catalogue rather than news. */
  baseline: boolean;
  /** From the release's details; null until they're read. */
  url: string | null;
  albumKey: ItemKey | null;
  preorder: boolean;
}

/** A track analysed in the player (decisions §72). A null BPM means it has no clear beat. */
export interface TrackBpmRecord {
  trackKey: ItemKey;
  bpm: Bpm;
  /** The way of detecting it, by `BPM_METHOD`. */
  method: number;
}

/** When a followed band's releases were last read. */
export interface BandReadRecord {
  bandId: number;
  readAt: number;
}

/** A followed account whose releases you don't want in the digest. */
export interface FollowMuteRecord {
  bandId: number;
  mutedAt: number;
}

/** A line of your own Purchases page (decisions §44), for Wrapped's money slide. */
export interface PurchaseRecord extends Purchase {
  fanId: number;
  /**
   * The release's owner count when a sync first saw the purchase, for "bought it at N owners"
   * (Wrapped 2027). Null when unknown, or when first seen over a week after paying.
   */
  ownersAtPurchase: number | null;
}

/** Since when a release was on your wishlist, kept once it moves into your collection (§44). */
export interface WishlistMarkRecord {
  fanId: number;
  itemKey: ItemKey;
  since: number;
}

/** What the scanner did in a calendar year (local time), for Wrapped 2027 (decisions §44). */
export interface ScanYearRecord {
  year: number;
  /** Requests the scanner sent. */
  requests: number;
  /** Fans first seen on a supporter list. */
  fansDiscovered: number;
  /** Fan collections read to the end (`done`, `partial` or `private`). */
  fansScanned: number;
  /** Release supporter lists read to the end. */
  releasesScanned: number;
}

/** A wishlist or cart change made from a Crater list, for Wrapped 2027 (decisions §44). */
export interface ListActionRecord {
  /** Auto-incremented, so optional only when adding. */
  id: number;
  itemKey: ItemKey;
  source: ListActionSource;
  action: 'wishlist' | 'unwishlist' | 'cart' | 'uncart';
  at: number;
}

/** Blanks the v7 fields on a crate mate stored before them, until the next recompute fills them. */
export function blankLately(crateMate: CrateMateRecord): void {
  crateMate.lately ??= null;
  crateMate.yearAgo ??= null;
  crateMate.latelyOverlap ??= 0;
}

/** Gives a job from before v8 its rank, and a fan job its `via` and a staged cursor. */
export function upgradeJobToV8(job: QueueJob): void {
  job.rank ??= 0;
  if (job.kind !== 'fan') return;
  job.via ??= null;
  const cursor = job.cursor as FanCursor | { token: string; scanned: number } | null;
  if (cursor && !('stage' in cursor)) job.cursor = { stage: 'full', ...cursor };
}

/**
 * Moves a weekly follow read queued before v19 from 2.75 to 3.5, behind the seed backlog
 * (decisions §23). Reads raised by opening the follows tab keep their place. The numbers are
 * frozen here: the upgrade must mean the same thing whatever the priorities become.
 */
export function demoteFollowReadToV19(job: QueueJob): void {
  if (job.kind === 'followReleases' && job.priority === 2.75) job.priority = 3.5;
}

/**
 * Moves a seed fan scan queued before v20 from 3 to 3.25, behind every seed supporter list
 * (decisions §5), due now instead of at its release's purchase time. Frozen numbers, as above.
 */
export function moveSeedFanToV20(job: QueueJob): void {
  if (job.kind !== 'fan' || job.priority !== 3) return;
  job.priority = 3.25;
  job.nextAttemptAt = Math.max(0, job.nextAttemptAt);
}

/**
 * Flags an item stored before v11 from its artist and title. Track artists aren't stored, so
 * that rule waits for the release page's next fetch (decisions §17).
 */
export function flagCompilation(item: StoredItem): void {
  item.compilation ??= isCompilation(item);
}

/**
 * A hide row in the v14 shape. Rows from before it were releases keyed by matchKey; the Dexie
 * upgrade and importing an older backup both bring them through here.
 */
export function upgradeHide(row: HideRecord | HiddenV13): HideRecord {
  if ('kind' in row) return row;
  return { kind: 'release', key: row.matchKey, hiddenAt: row.hiddenAt };
}

/** Tables newer than the oldest restorable backup, by the version that added them. */
export const TABLES_ADDED: Readonly<Record<string, number>> = {
  latelyCrateMates: 7,
  itemTags: 9,
  bands: 12,
  heard: 14,
  bandReleases: 15,
  bandReads: 15,
  followMutes: 15,
  fanOwnership: 21,
  matchOwnership: 21,
  collectionOrder: 22,
  stacks: 23,
  heardTracks: 24,
  purchases: 25,
  wishlistMarks: 25,
  scanYears: 25,
  listActions: 25,
  catalogs: 27,
};

/** Tables left out of backups: caches that refill themselves. */
export const TABLES_NOT_BACKED_UP: readonly string[] = ['catalogs', 'trackBpms'];

/**
 * Tables a later version dropped, by that version. A backup made before it still has them; their
 * rows are skipped on import.
 */
export const TABLES_DROPPED: Readonly<Record<string, number>> = {
  itemNotes: 18,
  itemPrices: 18,
  ownership: 26,
  ownershipMigration: 26,
};

/** Tables renamed since the oldest restorable backup: old name to new, as of `version`. */
export const TABLES_RENAMED: Readonly<Record<string, { to: string; version: number }>> = {
  twins: { to: 'crateMates', version: 13 },
  latelyTwins: { to: 'latelyCrateMates', version: 13 },
  // A new primary key, which Dexie can't change in place; rows go through upgradeHide.
  hidden: { to: 'hides', version: 14 },
};

export class CraterDb extends Dexie {
  items!: EntityTable<StoredItem, 'itemKey'>;
  bands!: EntityTable<BandRecord, 'bandId'>;
  fans!: EntityTable<FanRecord, 'fanId'>;
  fanOwnership!: EntityTable<FanOwnershipRecord, 'fanId'>;
  matchOwnership!: EntityTable<MatchOwnershipRecord, 'matchId'>;
  releaseSupporters!: EntityTable<ReleaseSupportersRecord, 'itemKey'>;
  me!: EntityTable<MeRecord, 'id'>;
  crateMates!: EntityTable<CrateMateRecord, 'fanId'>;
  /** The leaderboard by `lately` rather than `score`: the fans most in step with you now. */
  latelyCrateMates!: EntityTable<CrateMateRecord, 'fanId'>;
  queue!: EntityTable<QueueJob, 'id'>;
  fanMatches!: EntityTable<FanMatchesRecord, 'fanId'>;
  matchOwners!: EntityTable<MatchOwnersRecord, 'matchId'>;
  hides!: Table<HideRecord, [HideRecord['kind'], HideRecord['key']]>;
  heard!: EntityTable<HeardRecord, 'matchKey'>;
  heardTracks!: EntityTable<HeardTracksRecord, 'matchKey'>;
  following!: Table<FollowingRecord, FollowingKey>;
  tags!: EntityTable<TagRecord, 'id'>;
  itemTags!: EntityTable<ItemTagsRecord, 'itemKey'>;
  bandReleases!: Table<BandReleaseRecord, [number, ItemKey]>;
  bandReads!: EntityTable<BandReadRecord, 'bandId'>;
  followMutes!: EntityTable<FollowMuteRecord, 'bandId'>;
  collectionOrder!: EntityTable<CollectionOrderRecord, 'fanId'>;
  stacks!: Table<StackRecord, number>; // not EntityTable: Dexie's InsertType breaks on unions
  purchases!: EntityTable<PurchaseRecord, 'saleItemId'>;
  wishlistMarks!: Table<WishlistMarkRecord, [number, ItemKey]>;
  scanYears!: EntityTable<ScanYearRecord, 'year'>;
  listActions!: EntityTable<ListActionRecord, 'id'>;
  trackBpms!: EntityTable<TrackBpmRecord, 'trackKey'>;
  catalogs!: Table<CatalogRecord, string>; // not EntityTable: InsertType breaks on unions

  // Stays 'dighead', the working name: renaming the IndexedDB would orphan every existing local database.
  constructor(name = 'dighead') {
    super(name);
    // Never edit a released version: add a new this.version(n) with an upgrade instead.
    this.version(1).stores({
      items: 'itemKey, bandId, albumKey',
      fans: 'fanId, status, collectionFetchedAt',
      ownership: '[fanId+itemKey], fanId, itemKey, matchKey',
      releaseSupporters: 'itemKey',
      me: 'id',
      twins: 'fanId, score',
      queue: '++id, &[kind+target], [priority+nextAttemptAt]',
    });
    // v2: supporters indexed by fan (for progress), and jobs with a url and a cursor.
    // Phases 1-2 never enqueued anything, so there are no old-shape jobs worth migrating.
    this.version(2)
      .stores({ releaseSupporters: 'itemKey, *fanIds' })
      .upgrade((tx) => tx.table('queue').clear());
    // v3: labels on items, the match index scoring reads (decisions §6) and hidden releases.
    this.version(3)
      .stores({
        items: 'itemKey, bandId, albumKey, labelId',
        fanMatches: 'fanId',
        matchOwners: 'matchId',
        hidden: 'matchKey',
      })
      .upgrade(async (tx) => {
        await tx
          .table<ItemRecord>('items')
          .toCollection()
          .modify((item) => {
            item.label ??= null;
            item.labelId ??= null;
          });
        const index = buildMatchIndex(await tx.table<OwnershipRecord>('ownership').toArray());
        await tx.table('fanMatches').bulkPut(index.fanMatches);
        await tx.table('matchOwners').bulkPut(index.matchOwners);
      });
    // v4: when each fan was last seen, for forgetting long-unseen fans (decisions §9).
    this.version(4)
      .stores({ fans: 'fanId, status, collectionFetchedAt, lastSeenAt' })
      .upgrade(async (tx) => {
        const now = Date.now();
        await tx
          .table<FanRecord>('fans')
          .toCollection()
          .modify((fan) => {
            fan.lastSeenAt ??= fan.collectionFetchedAt ?? now;
          });
      });
    // v5: followings and your tags on them (decisions §8). New tables, so nothing to migrate.
    this.version(5).stores({
      following: '[kind+id], kind, *tagIds',
      tags: '++id, &nameKey',
    });
    // v6: track lists on fanMatches, so crate mate overlap can tell tracks of one album apart (§7).
    // Its rebuild from `ownership` was removed with that table (decisions §56): v26 clears it.
    this.version(6).stores({});
    // v7: purchase times on fanMatches and a second leaderboard for recent taste (§11).
    this.version(7)
      .stores({ latelyTwins: 'fanId, lately' })
      .upgrade((tx) => tx.table<CrateMateRecord>('twins').toCollection().modify(blankLately));
    // v8: a rank tie-break in the queue and staged fan jobs (decisions §12). Every old job
    // gets rank 0, so the order stays as it was.
    this.version(8)
      .stores({ queue: '++id, &[kind+target], [priority+nextAttemptAt+rank]' })
      .upgrade((tx) => tx.table<QueueJob>('queue').toCollection().modify(upgradeJobToV8));
    // v9: your tags on wishlist items (decisions §14). A new table, so nothing to migrate.
    this.version(9).stores({ itemTags: 'itemKey, *tagIds' });
    // v10: items by url, so page badges find a release from a link (decisions §15). Index only.
    this.version(10).stores({ items: 'itemKey, bandId, albumKey, labelId, url' });
    // v11: compilations flagged on items (decisions §17). No index, only the flag to fill in.
    this.version(11)
      .stores({})
      .upgrade((tx) => tx.table<StoredItem>('items').toCollection().modify(flagCompilation));
    // v12: smaller rows and fewer indexes (decisions §19). Items keep a slug and their band its
    // hosts, replacing the `url` index; ownership loses its unused `fanId` and `itemKey` indexes.
    this.version(12)
      .stores({
        items: 'itemKey, bandId, albumKey, labelId',
        bands: 'bandId, *hosts',
        ownership: '[fanId+itemKey], matchKey',
      })
      .upgrade((tx) => slimToV12(tx.table('items'), tx.table('bands')));
    // v13: the twins leaderboards renamed to crate mates (decisions §20). Dexie drops the old
    // tables only after the upgrade has copied their rows.
    this.version(13)
      .stores({
        crateMates: 'fanId, score',
        latelyCrateMates: 'fanId, lately',
        twins: null,
        latelyTwins: null,
      })
      .upgrade(async (tx) => {
        for (const [from, { to, version }] of Object.entries(TABLES_RENAMED)) {
          if (version === 13) await tx.table(to).bulkPut(await tx.table(from).toArray());
        }
      });
    // v14: hides of whole artists and labels next to releases, and heard releases (§22). The
    // primary key changes, so `hidden` is copied into `hides` and dropped, as in v13.
    this.version(14)
      .stores({ hides: '[kind+key]', heard: 'matchKey', hidden: null })
      .upgrade(async (tx) => {
        const old = await tx.table<HiddenV13>('hidden').toArray();
        await tx.table('hides').bulkPut(old.map(upgradeHide));
      });
    // v15: releases of the bands you follow, when each was read, and your mutes (decisions §23).
    // New tables, so nothing to migrate.
    this.version(15).stores({
      bandReleases: '[bandId+itemKey], bandId, releasedAt, firstSeenAt',
      bandReads: 'bandId',
      followMutes: 'bandId',
    });
    // v16: your notes and ratings, and wishlist prices (decisions §24). New tables, so nothing to
    // migrate; prices fill in on the next wishlist sync, which reads wishlist items with none.
    this.version(16).stores({ itemNotes: 'itemKey', itemPrices: 'itemKey' });
    // v17 held facts for list filters, filled in by an upgrade. The filters were removed the day
    // they shipped (decisions §25), so it no longer fills anything in.
    this.version(17).stores({});
    // v18: notes, ratings and wishlist prices removed (decisions §24). Facts already on `items`
    // and `bands` stay as unread fields: rewriting every item would make the upgrade take minutes
    // (§19), and a rescan writes each row afresh.
    this.version(18).stores({ itemNotes: null, itemPrices: null });
    // v19: weekly follow reads go behind the seed backlog (decisions §23).
    this.version(19)
      .stores({})
      .upgrade((tx) => tx.table<QueueJob>('queue').toCollection().modify(demoteFollowReadToV19));
    // v20: seed fans wait behind every seed list, scanned horizontally (decisions §5).
    this.version(20)
      .stores({})
      .upgrade((tx) => tx.table<QueueJob>('queue').toCollection().modify(moveSeedFanToV20));
    // v21: ownership packed one record per fan (decisions §27). Its background move of the old
    // rows was removed with them (§56): v26 drops whatever it never moved.
    this.version(21).stores({
      fanOwnership: 'fanId',
      matchOwnership: 'matchId',
      ownershipMigration: 'id',
    });
    // v22: your collection's order (decisions §29). Empty until the next sync fills it.
    this.version(22).stores({ collectionOrder: 'fanId' });
    // v23: saved stacks and tag stacks (decisions §36). A new table, so nothing to migrate.
    this.version(23).stores({ stacks: '++id, &tagId, updatedAt' });
    // v24: tracks heard of releases not yet heard in full (decisions §22). A new table.
    this.version(24).stores({ heardTracks: 'matchKey' });
    // v25: records for Crater Wrapped (decisions §44): your purchases, wishlist-since marks,
    // yearly scan counters and where list actions came from. New tables, so nothing to migrate.
    this.version(25).stores({
      purchases: 'saleItemId, fanId',
      wishlistMarks: '[fanId+itemKey]',
      scanYears: 'year',
      listActions: '++id, at',
    });
    // v26: the old ownership table goes (decisions §56), with three unused indexes and the
    // supporters-by-fan index, which every supporter page re-wrote for one small lookup.
    this.version(26)
      .stores({
        fans: 'fanId, status, lastSeenAt',
        releaseSupporters: 'itemKey',
        bandReleases: '[bandId+itemKey], releasedAt, firstSeenAt',
        stacks: '++id, &tagId',
        ownership: null,
        ownershipMigration: null,
      })
      .upgrade(dropUnmovedOwnership);
    // v27: reads of artists' and labels' catalogues (decisions §60). A new table.
    this.version(27).stores({ catalogs: 'source, readAt' });
    // v28: the BPM of tracks analysed in the player (decisions §72). A new table.
    this.version(28).stores({ trackBpms: 'trackKey' });
  }
}

/**
 * An install that never finished moving its rows into `fanOwnership` loses them with the table,
 * so everything derived from them is cleared too, rather than left out of step. Rescans refill it.
 */
async function dropUnmovedOwnership(tx: Transaction): Promise<void> {
  // In the `clear` phase every row is already packed; below v21 nothing ever flagged the move.
  const state: { phase: 'copy' | 'clear' } | undefined = await tx
    .table('ownershipMigration')
    .get('state');
  if (state ? state.phase === 'clear' : (await tx.table('ownership').count()) === 0) return;
  const derived = ['fanOwnership', 'matchOwnership', 'fanMatches', 'matchOwners'];
  await Promise.all(
    [...derived, 'crateMates', 'latelyCrateMates'].map((name) => tx.table(name).clear()),
  );
}

/**
 * Rewrites items in the v12 shape (decisions §19): host and slug with defaults left out, and
 * each band's hosts in `bands`. The Dexie upgrade runs it, and so does importing an older backup
 * (migrateRows). Ownership rows aren't rewritten: reads take a stored 'collection' as written,
 * new rows leave it out, and rewriting 10⁶ rows made the upgrade take minutes.
 */
export async function slimToV12(
  items: EntityTable<StoredItem, 'itemKey'>,
  bands: EntityTable<BandRecord, 'bandId'>,
): Promise<void> {
  const known = new Map<number, BandRecord>();
  await items.toCollection().modify((row, ctx) => {
    const { stored, band } = storeItem(readItem(row, undefined), known.get(row.bandId));
    if (band) known.set(band.bandId, band);
    ctx.value = stored;
  });
  await bands.bulkPut([...known.values()]);
}
