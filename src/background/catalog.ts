// The Artist and Label tabs' requests and the event that refreshes them (decisions §60).

import { isBandcampUrl, isVariousArtists, RELEASE_PAGE_PATTERNS, type ItemKey } from '../bandcamp';
import { db, getItem, getMe, getQueuedJob, type CatalogJob } from '../db';
import type { CatalogResult, CatalogWant } from '../shared/catalog';
import { broadcastToTabs } from '../shared/messages';
import { loadSettings } from '../shared/settings';
import { computeCatalogRows } from './recommend/catalog';
import { loadCatalog } from './scanner';
import { solveCatalog } from './scanner/catalog';

export interface CatalogRequest {
  kind: CatalogWant['kind'];
  itemKey: ItemKey;
  /** On a track page, count the album's buyers too (decisions §17). */
  albumBuyers: boolean;
  /** Queue the reads still missing. False only answers from the cache. */
  read: boolean;
}

/** The open release's tab: its ranked catalogue, the read it waits for, or that it doesn't apply. */
export async function getCatalog({
  kind,
  itemKey,
  albumBuyers,
  read,
}: CatalogRequest): Promise<CatalogResult> {
  const base = { kind, releaseKey: itemKey };
  const release = await getItem(db, itemKey);
  if (!release) throw new Error(`release ${itemKey} isn't saved yet`);
  // A VA placeholder names no one to search for (decisions §17).
  if (kind === 'artist' && isVariousArtists(release.artist)) return { ...base, state: 'none' };
  const album = release.albumKey === null ? undefined : await getItem(db, release.albumKey);
  const want: CatalogWant = {
    kind,
    artist: release.artist,
    sellerId: release.bandId,
    sellerOrigin: isBandcampUrl(release.url) ? new URL(release.url).origin : null,
    labelId: release.labelId ?? album?.labelId ?? null,
  };
  const plan = read ? await loadCatalog(itemKey, want) : await solveCatalog(db, want, Date.now());
  if (plan.state === 'pending') {
    const target: CatalogJob['target'] = `${kind}:${itemKey}`;
    const queued = (await getQueuedJob(db, 'catalog', target)) !== undefined;
    return { ...base, state: 'reading', step: plan.step, queued };
  }
  const { catalog } = plan;
  if (catalog.kind === 'label' && catalog.label === null) return { ...base, state: 'none' };
  const [me, settings] = await Promise.all([getMe(db), loadSettings()]);
  const rows = await computeCatalogRows(db, itemKey, catalog, me?.fanId ?? null, {
    albumBuyers,
    ignoreCompilations: settings.ignoreCompilations,
    pageSellerId: release.bandId,
  });
  return {
    ...base,
    state: 'ready',
    name: catalog.kind === 'artist' ? catalog.artist : (catalog.label?.name ?? ''),
    ambiguous: catalog.kind === 'artist' && catalog.ambiguous,
    rows,
  };
}

/**
 * A catalog job read something or ended: tabs showing it get the new answer. Answered from the
 * cache only, so a dropped job isn't queued again in a loop; Try again does that.
 */
export async function broadcastCatalog(target: CatalogJob['target']): Promise<void> {
  const split = target.indexOf(':');
  const result = await getCatalog({
    kind: target.slice(0, split) as CatalogWant['kind'],
    itemKey: target.slice(split + 1) as ItemKey,
    albumBuyers: true,
    read: false,
  });
  await broadcastToTabs(RELEASE_PAGE_PATTERNS, 'catalog', result);
}
