// A catalog job (decisions §60): the reads an artist's or label's catalogue needs, one request
// per run. Each run asks the planner what's still missing, so a killed worker, or a read another
// job already cached, costs nothing.

import {
  fetchAlbumSearch,
  fetchBandSearch,
  isBandcampUrl,
  type ItemKey,
  bandDetailsRequest,
  musicPageRequest,
  ParserError,
  parseBandCatalog,
  parseMusicPage,
  parseReleaseDates,
} from '../../bandcamp';
import { getCatalogsReadAfter, putCatalog, setItemReleaseDates, type CatalogJob } from '../../db';
import { sourceOf } from '../../scoring/catalogPlan';
import type { CatalogStep } from '../../shared/catalog';
import { solveCatalog } from './catalog';
import { CATALOG_FRESH_MS } from './freshness';
import type { StepContext, StepResult } from './context';

/** Object.entries types its keys as strings; these are the item keys the parser wrote. */
const datesByItem = (dates: Record<ItemKey, number>) =>
  new Map(Object.entries(dates) as [ItemKey, number][]);

function checkBand(expected: number, got: number): void {
  if (got !== expected)
    throw new ParserError('music page', `expected band ${expected}, got ${got}`);
}

async function readStep(ctx: StepContext, step: CatalogStep): Promise<void> {
  const base = { source: sourceOf(step), readAt: ctx.now };
  switch (step.kind) {
    case 'bands':
      return putCatalog(ctx.db, {
        ...base,
        kind: 'bands',
        hits: await fetchBandSearch(ctx.fetchJson, step.text),
      });
    case 'albums':
      return putCatalog(ctx.db, {
        ...base,
        kind: 'albums',
        releases: await fetchAlbumSearch(ctx.fetchJson, step.text),
      });
    case 'band': {
      const music = step.origin !== null && isBandcampUrl(step.origin);
      if (music) {
        const catalog = parseMusicPage(
          await ctx.fetchText(musicPageRequest(step.origin as string)),
        );
        checkBand(step.bandId, catalog.bandId);
        // Upgrading a band_details read: its dates are still good, so no second request for them.
        const known = (
          await getCatalogsReadAfter(ctx.db, [base.source], ctx.now - CATALOG_FRESH_MS)
        ).get(base.source);
        const dates = known?.kind === 'band' ? known.dates : undefined;
        return putCatalog(ctx.db, {
          ...base,
          kind: 'band',
          via: 'music',
          catalog,
          ...(dates && { dates }),
        });
      }
      // band_details has the dates too: one request covers both.
      const json = await ctx.fetchJson(bandDetailsRequest(step.bandId));
      const catalog = parseBandCatalog(json);
      checkBand(step.bandId, catalog.bandId);
      const dates = parseReleaseDates(json);
      await setItemReleaseDates(ctx.db, datesByItem(dates));
      return putCatalog(ctx.db, { ...base, kind: 'band', via: 'details', catalog, dates });
    }
    case 'dates': {
      const dates = parseReleaseDates(await ctx.fetchJson(bandDetailsRequest(step.bandId)));
      await setItemReleaseDates(ctx.db, datesByItem(dates));
      const record = (await getCatalogsReadAfter(ctx.db, [base.source], 0)).get(base.source);
      if (record?.kind !== 'band') return;
      return putCatalog(ctx.db, { ...record, dates });
    }
  }
}

export async function runCatalogStep(ctx: StepContext, job: CatalogJob): Promise<StepResult> {
  const before = await solveCatalog(ctx.db, job.want, ctx.now);
  if (before.state === 'pending') await readStep(ctx, before.step);
  const after = before.state === 'ready' ? before : await solveCatalog(ctx.db, job.want, ctx.now);
  return after.state === 'ready'
    ? { next: null, event: 'finished', parsed: 'catalog' }
    : {
        next: { cursor: { reads: (job.cursor?.reads ?? 0) + 1 } },
        event: 'continued',
        parsed: 'catalog',
      };
}
