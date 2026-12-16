// The Artist and Label tabs' data (decisions §60): what the cache already answers, and the job
// that reads the rest. The cache holds one record per read; the planner says which is missing.

import { bandsTiedToArtist, enqueueAt, getCatalogsReadAfter, type CraterDb } from '../../db';
import type { ItemKey } from '../../bandcamp';
import {
  bandSource,
  exactMatchIds,
  planArtist,
  planLabel,
  searchSource,
  trustedAccounts,
} from '../../scoring/catalogPlan';
import type { CatalogPlan, CatalogWant } from '../../shared/catalog';
import { CATALOG_FRESH_MS } from './freshness';
import { FOREGROUND } from './priority';

/** Before this release's own supporter pages, which wait at rank 0 (decisions §60). */
const CATALOG_RANK = -1;

/** What the cache answers now: the catalogue, or the next read it's waiting for. */
export async function solveCatalog(
  db: CraterDb,
  want: CatalogWant,
  now: number,
): Promise<CatalogPlan> {
  const fresh = now - CATALOG_FRESH_MS;
  const read = (sources: string[]) => getCatalogsReadAfter(db, sources, fresh);
  if (want.kind === 'label') {
    const sources = [want.sellerId, ...(want.labelId === null ? [] : [want.labelId])];
    return planLabel(want, await read(sources.map(bandSource)));
  }
  const docs = new Map(
    await read([
      bandSource(want.sellerId),
      searchSource('band', want.artist),
      searchSource('album', want.artist),
    ]),
  );
  const seller = docs.get(bandSource(want.sellerId));
  const bands = docs.get(searchSource('band', want.artist));
  const albums = docs.get(searchSource('album', want.artist));
  if (seller?.kind !== 'band' || bands?.kind !== 'bands') return planArtist(want, docs, new Set());
  const exact = exactMatchIds(bands.hits, want.artist);
  // Only several same-named accounts need our own data to tell them apart.
  const tied =
    exact.length > 1 ? await bandsTiedToArtist(db, exact, want.artist) : new Set<number>();
  const accounts = trustedAccounts(want, seller.catalog, bands.hits, tied);
  // The accounts search hits are sold from too: their band_details date the hits (decisions §62).
  const hitSellers = albums?.kind === 'albums' ? albums.releases.map((r) => r.sellerId) : [];
  const bandIds = new Set([...accounts.map((a) => a.bandId), ...hitSellers]);
  for (const [source, record] of await read([...bandIds].map(bandSource))) {
    docs.set(source, record);
  }
  return planArtist(want, docs, tied);
}

/**
 * The tab opened for a release: the catalogue if it's cached, else the job that reads it is
 * queued (the caller kicks the scanner) and the next read is returned for the loading line.
 */
export async function requestCatalog(
  db: CraterDb,
  itemKey: ItemKey,
  want: CatalogWant,
  now: number,
): Promise<CatalogPlan> {
  const plan = await solveCatalog(db, want, now);
  if (plan.state === 'pending') {
    // Due from the start of time, so it runs before the open release's pages, which are due now.
    await enqueueAt(
      db,
      [
        {
          spec: { kind: 'catalog', target: `${want.kind}:${itemKey}`, want },
          at: 0,
          rank: CATALOG_RANK,
        },
      ],
      FOREGROUND,
    );
  }
  return plan;
}
