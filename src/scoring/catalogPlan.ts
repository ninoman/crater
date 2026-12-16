// Which reads an artist's or label's catalogue still needs, and the catalogue once they're in
// (decisions §60). Pure: the cache's records come in, the next read or the answer goes out.

import type { BandCatalog, BandSearchHit, CatalogRelease, ItemKey } from '../bandcamp';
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
    case 'dates':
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
  const failed = docs.get(bandSource(bandId));
  if (failed?.kind === 'unreadable') {
    return failed.via === 'music' ? { kind: 'band', bandId, origin: null } : null;
  }
  const doc = bandDoc(docs, bandId);
  if (doc?.via === 'music' || doc?.noMusic) return null;
  const origin = hint ?? doc?.catalog.url ?? null;
  if (origin !== null && isBandcampUrl(origin)) return { kind: 'band', bandId, origin };
  return doc ? null : { kind: 'band', bandId, origin: null };
}

/** The account's release dates, or the read to get them. */
function datesStep(bandId: number, docs: CatalogDocs): CatalogStep | null {
  const doc = bandDoc(docs, bandId);
  return doc && !doc.dates ? { kind: 'dates', bandId } : null;
}

function datesOf(docs: CatalogDocs, bandIds: Iterable<number>): Record<ItemKey, number> {
  const dates: Record<ItemKey, number> = {};
  for (const bandId of bandIds) Object.assign(dates, bandDoc(docs, bandId)?.dates);
  return dates;
}

function by(name: string) {
  const wanted = normalizeName(name);
  return (release: CatalogRelease) => normalizeName(release.artist) === wanted;
}

const words = (name: string) =>
  ` ${normalizeName(name)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;

/** The artist line names them, alone or in a collaboration ("X & Y", "X feat. Y"). */
function featuring(name: string) {
  const wanted = words(name);
  return (release: CatalogRelease) => words(release.artist).includes(wanted);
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

/**
 * The read the tab's own account still needs. One skipped as unreadable for another tab is read
 * again: without it this tab has nothing to show, so its failure is the tab's error.
 */
function essentialStep(bandId: number, hint: string | null, docs: CatalogDocs) {
  const step = bandStep(bandId, hint, docs);
  if (step || bandDoc(docs, bandId)) return step;
  return { kind: 'band' as const, bandId, origin: null };
}

/** The seller's own record, or the read to get it. */
function sellerOrStep(want: CatalogWant, docs: CatalogDocs) {
  const step = essentialStep(want.sellerId, want.sellerOrigin, docs);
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
  const pageAccounts = [...trusted, ...(trusted.has(seller.bandId) ? [] : [seller.bandId])];
  for (const bandId of pageAccounts) {
    const step = datesStep(bandId, docs);
    if (step) return pending(step);
  }
  const ambiguous = exactMatches(bands.hits, want.artist).length > 1;
  const proven = (release: CatalogRelease) =>
    trusted.has(release.sellerId) || release.sellerId === want.sellerId || !ambiguous;
  // Search hits carry no date: their sellers' band_details do (decisions §62).
  const hitSellers = [
    ...new Set(
      albums.releases
        .filter(by(want.artist))
        .filter(proven)
        .map((r) => r.sellerId),
    ),
  ].filter((bandId) => !pageAccounts.includes(bandId));
  for (const bandId of hitSellers) {
    // Only their dates are wanted, so band_details is enough: no /music read.
    const doc = docs.get(bandSource(bandId));
    const step =
      doc === undefined || (doc.kind === 'unreadable' && doc.via === 'music')
        ? { kind: 'band' as const, bandId, origin: null }
        : datesStep(bandId, docs);
    if (step) return pending(step);
  }
  const releases = new Map<string, CatalogRelease>();
  const add = (release: CatalogRelease) => {
    // The same release from `/music` and from search: keep the one with a URL.
    if (!releases.get(release.itemKey)?.url) releases.set(release.itemKey, release);
  };
  // Their own account may sell other artists' records too: only theirs (changed 2026-12-15).
  const pages = [...trusted].map(
    (bandId) => bandDoc(docs, bandId)?.catalog.releases.filter(featuring(want.artist)) ?? [],
  );
  if (!trusted.has(seller.bandId)) pages.push(seller.releases.filter(by(want.artist)));
  for (const page of pages) page.forEach(add);
  const unproven: CatalogRelease[] = [];
  for (const release of albums.releases.filter(by(want.artist))) {
    if (proven(release)) add(release);
    else unproven.push(release);
  }
  const catalog: ArtistCatalog = {
    kind: 'artist',
    artist: want.artist,
    releases: [...releases.values()],
    unproven: unproven.filter((release) => !releases.has(release.itemKey)),
    ambiguous,
    trustedBandIds: [...trusted],
    pageOrder: interleave(pages.map((page) => page.map((release) => release.itemKey))),
    dates: datesOf(docs, [...hitSellers, ...pageAccounts]),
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

/**
 * Several accounts' newest-first lists as one: each account's first release, then each one's
 * second, and so on. Without release dates that's the fairest merge; the artist's own account
 * leads each round.
 */
export function interleave(lists: readonly ItemKey[][]): ItemKey[] {
  const merged = new Set<ItemKey>();
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const key = list[i];
      if (key !== undefined) merged.add(key);
    }
  }
  return [...merged];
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
    const step = essentialStep(labelId, null, docs);
    if (step) return pending(step);
    label = bandDoc(docs, labelId);
  }
  const dates = label ? datesStep(label.catalog.bandId, docs) : null;
  if (dates) return pending(dates);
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
    pageOrder: doc?.catalog.releases.map((release) => release.itemKey) ?? [],
    dates: doc?.dates ?? {},
  };
  return { state: 'ready', catalog };
}
