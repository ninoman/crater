// A catalog job (decisions §60): the reads an artist's or label's catalogue needs, one request
// per run. Each run asks the planner what's still missing, so a killed worker, or a read another
// job already cached, costs nothing.

import {
  fetchAlbumSearch,
  fetchBandCatalog,
  fetchBandSearch,
  isBandcampUrl,
  musicPageRequest,
  ParserError,
  parseMusicPage,
} from '../../bandcamp';
import { putCatalog, type CatalogJob } from '../../db';
import { sourceOf } from '../../scoring/catalogPlan';
import type { CatalogStep } from '../../shared/catalog';
import { solveCatalog } from './catalog';
import type { StepContext, StepResult } from './context';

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
      const catalog = music
        ? parseMusicPage(await ctx.fetchText(musicPageRequest(step.origin as string)))
        : await fetchBandCatalog(ctx.fetchJson, step.bandId);
      if (catalog.bandId !== step.bandId) {
        throw new ParserError('music page', `expected band ${step.bandId}, got ${catalog.bandId}`);
      }
      return putCatalog(ctx.db, {
        ...base,
        kind: 'band',
        via: music ? 'music' : 'details',
        catalog,
      });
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
