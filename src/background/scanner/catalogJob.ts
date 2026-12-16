// A catalog job (decisions §60): the reads an artist's or label's catalogue needs, one request
// per run. Each run asks the planner what's still missing, so a killed worker, or a read another
// job already cached, costs nothing.

import {
  fetchAlbumSearch,
  fetchBandSearch,
  isBandcampUrl,
  type ItemKey,
  BandcampApiError,
  bandDetailsRequest,
  musicPageRequest,
  ParserError,
  parseBandCatalog,
  parseMusicPage,
  parseReleaseDates,
} from '../../bandcamp';
import { getCatalogsReadAfter, putCatalog, setItemReleaseDates, type CatalogJob } from '../../db';
import { sourceOf } from '../../scoring/catalogPlan';
import type { CatalogStep, CatalogWant } from '../../shared/catalog';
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

/** An answer we can't read, as opposed to a throttle or a network error, which retry. */
const isUnexpected = (error: unknown) =>
  error instanceof ParserError || error instanceof BandcampApiError;

/** The account the tab is: without its catalogue there's nothing to show. */
const isEssential = (want: CatalogWant, bandId: number) =>
  bandId === want.sellerId || (want.kind === 'label' && bandId === want.labelId);

/**
 * One account's unexpected answer doesn't sink the catalogue (decisions §62): a `/music` that
 * isn't one falls back to `band_details`, and an account the tab can do without is skipped, its
 * rows undated. Only the tab's own account failing both ways shows the error.
 */
async function readOrDegrade(ctx: StepContext, step: CatalogStep, want: CatalogWant) {
  try {
    await readStep(ctx, step);
  } catch (error) {
    if (!isUnexpected(error)) throw error;
    const source = sourceOf(step);
    if (step.kind === 'dates') {
      const record = (await getCatalogsReadAfter(ctx.db, [source], 0)).get(source);
      if (record?.kind !== 'band') throw error;
      return putCatalog(ctx.db, { ...record, dates: {} });
    }
    const via = step.kind === 'band' && step.origin !== null && isBandcampUrl(step.origin);
    if (step.kind !== 'band' || (!via && isEssential(want, step.bandId))) throw error;
    console.warn('crater: catalogue goes on without an account', step, error);
    return putCatalog(ctx.db, {
      source,
      readAt: ctx.now,
      kind: 'unreadable',
      via: via ? 'music' : 'details',
    });
  }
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
      const prior = (await getCatalogsReadAfter(ctx.db, [base.source], 0)).get(base.source);
      const noMusic = prior?.kind === 'unreadable' || (prior?.kind === 'band' && prior.noMusic);
      return putCatalog(ctx.db, {
        ...base,
        kind: 'band',
        via: 'details',
        catalog,
        dates,
        ...(noMusic && { noMusic: true as const }),
      });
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
  if (before.state === 'pending') await readOrDegrade(ctx, before.step, job.want);
  const after = before.state === 'ready' ? before : await solveCatalog(ctx.db, job.want, ctx.now);
  return after.state === 'ready'
    ? { next: null, event: 'finished', parsed: 'catalog' }
    : {
        next: { cursor: { reads: (job.cursor?.reads ?? 0) + 1 } },
        event: 'continued',
        parsed: 'catalog',
      };
}
