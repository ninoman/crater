// Which reads an artist's or label's catalogue still needs, and the catalogue once they're in
// (decisions §60). Pure: the cache's records come in, the next read or the answer goes out.

import type { BandCatalog, BandSearchHit, CatalogRelease } from '../bandcamp';
import { isBandcampUrl } from '../bandcamp';
import type {
  ArtistCatalog,
  CatalogPlan,
  CatalogRecord,
  CatalogStep,
  CatalogWant,
  LabelCatalog,
} from '../shared/catalog';
import { normalizeName } from '../shared/names';

export type CatalogDocs = ReadonlyMap<string, CatalogRecord>;

export function bandSource(bandId: number): string {
  return `band:${bandId}`;
}

export function searchSource(kind: 'band' | 'album', text: string): string {
  return `search:${kind}:${normalizeName(text)}`;
}

/** The cache source a read fills. */
export function sourceOf(step: CatalogStep): string {
  switch (step.kind) {
    case 'bands':
      return searchSource('band', step.text);
    case 'albums':
      return searchSource('album', step.text);
    case 'band':
      return bandSource(step.bandId);
  }
}

interface Account {
  bandId: number;
  /** Where it lives, when known. */
  origin: string | null;
}

function bandDoc(docs: CatalogDocs, bandId: number) {
  const doc = docs.get(bandSource(bandId));
  return doc?.kind === 'band' ? doc : undefined;
}

/**
 * The read an account's catalogue still needs. `/music` has URLs, so it's read wherever the
 * account lives on bandcamp.com; a custom domain, or an account whose home isn't known yet, is
 * read through `band_details`, which also says where it lives.
 */
function bandStep(bandId: number, hint: string | null, docs: CatalogDocs): CatalogStep | null {
  const doc = bandDoc(docs, bandId);
  if (doc?.via === 'music') return null;
  const origin = hint ?? doc?.catalog.url ?? null;
  if (origin !== null && isBandcampUrl(origin)) return { kind: 'band', bandId, origin };
  return doc ? null : { kind: 'band', bandId, origin: null };
}

function by(name: string) {
  const wanted = normalizeName(name);
  return (release: CatalogRelease) => normalizeName(release.artist) === wanted;
}

function exactMatches(hits: readonly BandSearchHit[], artist: string): BandSearchHit[] {
  return hits.filter((hit) => normalizeName(hit.name) === normalizeName(artist));
}

/**
 * The accounts that are the artist's own (decisions §60 §1): the seller when it's named for them,
 * else the roster accounts a label sells their releases from, else the band search's exact match,
 * and with several of those only the ones `tied` (our data ties them to this artist).
 */
export function trustedAccounts(
  want: CatalogWant,
  seller: BandCatalog,
  searched: readonly BandSearchHit[],
  tied: ReadonlySet<number>,
): Account[] {
  if (normalizeName(seller.name) === normalizeName(want.artist)) {
    return [{ bandId: seller.bandId, origin: seller.url }];
  }
  const roster = new Map<number, Account>();
  for (const release of seller.releases.filter(by(want.artist))) {
    if (release.sellerId === seller.bandId || roster.has(release.sellerId)) continue;
    roster.set(release.sellerId, {
      bandId: release.sellerId,
      origin: release.url ? new URL(release.url).origin : null,
    });
  }
  if (roster.size > 0) return [...roster.values()];
  const exact = exactMatches(searched, want.artist);
  return exact
    .filter((hit) => exact.length === 1 || tied.has(hit.bandId))
    .map((hit) => ({ bandId: hit.bandId, origin: hit.url }));
}

/** The name of every exact match of the band search: the accounts `tied` should be asked about. */
export function exactMatchIds(searched: readonly BandSearchHit[], artist: string): number[] {
  return exactMatches(searched, artist).map((hit) => hit.bandId);
}

const pending = (step: CatalogStep): CatalogPlan => ({ state: 'pending', step });

/** The seller's own record, or the read to get it. */
function sellerOrStep(want: CatalogWant, docs: CatalogDocs) {
  const step = bandStep(want.sellerId, want.sellerOrigin, docs);
  return step ? { step } : { seller: bandDoc(docs, want.sellerId)?.catalog as BandCatalog };
}

/** `tied`: which of the band search's exact matches our data ties to this artist. */
export function planArtist(
  want: CatalogWant,
  docs: CatalogDocs,
  tied: ReadonlySet<number>,
): CatalogPlan {
  const read = sellerOrStep(want, docs);
  if (read.step) return pending(read.step);
  const { seller } = read;
  const bands = docs.get(searchSource('band', want.artist));
  if (bands?.kind !== 'bands') return pending({ kind: 'bands', text: want.artist });
  const albums = docs.get(searchSource('album', want.artist));
  if (albums?.kind !== 'albums') return pending({ kind: 'albums', text: want.artist });

  const accounts = trustedAccounts(want, seller, bands.hits, tied);
  for (const account of accounts) {
    const step = bandStep(account.bandId, account.origin, docs);
    if (step) return pending(step);
  }

  const trusted = new Set(accounts.map((account) => account.bandId));
  const ambiguous = exactMatches(bands.hits, want.artist).length > 1;
  const releases = new Map<string, CatalogRelease>();
  const add = (release: CatalogRelease) => {
    // The same release from `/music` and from search: keep the one with a URL.
    if (!releases.get(release.itemKey)?.url) releases.set(release.itemKey, release);
  };
  for (const bandId of trusted) bandDoc(docs, bandId)?.catalog.releases.forEach(add);
  seller.releases.filter(by(want.artist)).forEach(add);
  const unproven: CatalogRelease[] = [];
  for (const release of albums.releases.filter(by(want.artist))) {
    const proven =
      trusted.has(release.sellerId) || release.sellerId === want.sellerId || !ambiguous;
    if (proven) add(release);
    else unproven.push(release);
  }
  const catalog: ArtistCatalog = {
    kind: 'artist',
    artist: want.artist,
    releases: [...releases.values()],
    unproven: unproven.filter((release) => !releases.has(release.itemKey)),
    ambiguous,
    trustedBandIds: [...trusted],
  };
  return { state: 'ready', catalog };
}

/**
 * Named for the artist and not flagged a label: their own account, even when its /music carries a
 * guest's EP or a comp (decisions §60 §2, changed 2026-12-15).
 */
function isArtistsOwn(catalog: BandCatalog, artist: string): boolean {
  return !catalog.isLabel && normalizeName(catalog.name) === normalizeName(artist);
}

function isLabel(catalog: BandCatalog): boolean {
  return catalog.isLabel || new Set(catalog.releases.map((r) => normalizeName(r.artist))).size > 1;
}

export function planLabel(want: CatalogWant, docs: CatalogDocs): CatalogPlan {
  const read = sellerOrStep(want, docs);
  if (read.step) return pending(read.step);
  let label = bandDoc(docs, want.sellerId);
  if (label && (!isLabel(label.catalog) || isArtistsOwn(label.catalog, want.artist))) {
    // Sold from the artist's account: the label is the one the release names.
    const labelId = want.labelId;
    if (labelId === null || labelId === want.sellerId) return readyLabel(null);
    const step = bandStep(labelId, null, docs);
    if (step) return pending(step);
    label = bandDoc(docs, labelId);
  }
  return readyLabel(label ?? null);
}

function readyLabel(doc: ReturnType<typeof bandDoc> | null): CatalogPlan {
  const catalog: LabelCatalog = {
    kind: 'label',
    label: doc
      ? { bandId: doc.catalog.bandId, name: doc.catalog.name, url: doc.catalog.url }
      : null,
    releases: doc?.catalog.releases ?? [],
    hasUrls: doc?.via === 'music',
  };
  return { state: 'ready', catalog };
}
