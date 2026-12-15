import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureJson, fixtureText } from '../../../tests/fixtures';
import type { BandcampRequest } from '../../bandcamp';
import { ParserError } from '../../bandcamp';
import { CraterDb, enqueue, getQueuedJob, nextJob, putCatalog, type CatalogJob } from '../../db';
import type { CatalogWant } from '../../shared/catalog';
import { DEFAULT_SETTINGS } from '../../shared/settings';
import { requestCatalog } from './catalog';
import { runCatalogStep } from './catalogJob';
import type { StepContext } from './context';
import { CATALOG_FRESH_MS } from './freshness';
import { FOREGROUND } from './priority';

const NOW = Date.UTC(2026, 11, 15);
const PEACEFROG = 3648395603;
const NEIL = 4091626084;

let db: CraterDb;
beforeEach(() => {
  db = new CraterDb(`catalog-${Math.random()}`);
});
afterEach(async () => {
  await db.delete();
});

/** An account's /music page in the shape Bandcamp serves, with cards for `items` (id, artist). */
function musicPage(bandId: number, name: string, host: string, items: [number, string][]) {
  const band = JSON.stringify({ id: bandId, name, url: `https://${host}.bandcamp.com` });
  const cards = items
    .map(
      ([id, artist]) =>
        `<li data-item-id="album-${id}" data-band-id="${bandId}" class="x"><a href="/album/r${id}"><p class="title">R${id}<br><span class="artist-override">${artist}</span></p></a></li>`,
    )
    .join('');
  return `<script data-band="${band.replaceAll('"', '&quot;')}"></script>${cards}`;
}

/** Serves the fixtures (Peacefrog's /music, the two searches) and Neil's own account. */
function fakeBandcamp(pages: Record<string, string> = {}) {
  const urls: string[] = [];
  const fetchText = vi.fn(async (request: BandcampRequest) => {
    urls.push(request.url);
    const page =
      pages[request.url] ??
      (request.url === 'https://peacefrog.bandcamp.com/music'
        ? fixtureText('music-page-label.html')
        : musicPage(NEIL, 'Neil Landstrumm', 'neillandstrumm', [[1, 'Neil Landstrumm']]));
    return page;
  });
  const fetchJson = vi.fn(async (request: BandcampRequest) => {
    urls.push(request.url);
    if (request.url.endsWith('autocomplete_elastic')) {
      const body = JSON.parse(request.init.body as string) as { search_filter: string };
      return fixtureJson(body.search_filter === 'b' ? 'search-bands.json' : 'search-albums.json');
    }
    throw new Error(`unexpected ${request.url}`);
  });
  return { urls, fetchText, fetchJson };
}

function context(fake: ReturnType<typeof fakeBandcamp>, now = NOW): StepContext {
  return {
    db,
    fetchJson: fake.fetchJson,
    fetchText: fake.fetchText,
    settings: DEFAULT_SETTINGS,
    now,
  };
}

const WANT: CatalogWant = {
  kind: 'artist',
  artist: 'Neil Landstrumm',
  sellerId: PEACEFROG,
  sellerOrigin: 'https://peacefrog.bandcamp.com',
  labelId: null,
};

async function job(): Promise<CatalogJob> {
  const queued = await getQueuedJob(db, 'catalog', 'artist:a2474777627');
  if (queued?.kind !== 'catalog') throw new Error('no catalog job queued');
  return queued;
}

describe('the artist catalogue of a label release', () => {
  it('reads the label, both searches and the artist account, one request per run', async () => {
    const fake = fakeBandcamp();
    const first = await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(first).toMatchObject({ state: 'pending', step: { kind: 'band', bandId: PEACEFROG } });

    let queued = await job();
    const results = [];
    for (let run = 0; run < 4; run += 1) {
      const before = fake.urls.length;
      const result = await runCatalogStep(context(fake), queued);
      expect(fake.urls.length - before).toBe(1);
      results.push(result.event);
      if (result.next) queued = { ...queued, cursor: result.next.cursor } as CatalogJob;
    }
    expect(results).toEqual(['continued', 'continued', 'continued', 'finished']);
    expect(fake.urls).toEqual([
      'https://peacefrog.bandcamp.com/music',
      'https://bandcamp.com/api/bcsearch_public_api/1/autocomplete_elastic',
      'https://bandcamp.com/api/bcsearch_public_api/1/autocomplete_elastic',
      'https://neillandstrumm.bandcamp.com/music',
    ]);

    const plan = await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(plan).toMatchObject({
      state: 'ready',
      catalog: { kind: 'artist', ambiguous: false, trustedBandIds: [NEIL] },
    });
    if (plan.state === 'ready' && plan.catalog.kind === 'artist') {
      const sellers = new Set(plan.catalog.releases.map((r) => r.sellerId));
      // Neil's account, Peacefrog's own, and the other labels from the album search.
      expect(sellers.size).toBeGreaterThan(10);
      expect(plan.catalog.releases.every((r) => r.artist === 'Neil Landstrumm')).toBe(true);
    }
  });

  it('queues the read before the open release’s own pages', async () => {
    await enqueue(
      db,
      [{ kind: 'release', target: 'a1', url: 'https://x.bandcamp.com/album/a' }],
      FOREGROUND,
      NOW,
    );
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(await job()).toMatchObject({ priority: FOREGROUND, rank: -1 });
    expect(await nextJob(db, NOW)).toMatchObject({ kind: 'catalog' });
  });

  it('does not queue twice, and queues nothing once the cache answers', async () => {
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(await db.queue.count()).toBe(1);

    const fake = fakeBandcamp();
    const queued = await job();
    for (let run = 0; run < 4; run += 1) await runCatalogStep(context(fake), queued);
    await db.queue.clear();
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(await db.queue.count()).toBe(0);
  });

  it('reads again once a read is a week old', async () => {
    const fake = fakeBandcamp();
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    const queued = await job();
    for (let run = 0; run < 4; run += 1) await runCatalogStep(context(fake), queued);
    const later = NOW + CATALOG_FRESH_MS;
    expect(await requestCatalog(db, 'a2474777627', WANT, later - 1)).toMatchObject({
      state: 'ready',
    });
    expect(await requestCatalog(db, 'a2474777627', WANT, later)).toMatchObject({
      state: 'pending',
    });
  });

  it('finishes without a request when another job already cached everything', async () => {
    const fake = fakeBandcamp();
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    const queued = await job();
    for (let run = 0; run < 4; run += 1) await runCatalogStep(context(fake), queued);
    fake.urls.length = 0;
    expect(await runCatalogStep(context(fake), queued)).toMatchObject({
      next: null,
      event: 'finished',
    });
    expect(fake.urls).toEqual([]);
  });

  it('fails as a parser error when the page is another account’s', async () => {
    const fake = fakeBandcamp({
      'https://peacefrog.bandcamp.com/music': musicPage(1, 'Other', 'other', []),
    });
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    await expect(runCatalogStep(context(fake), await job())).rejects.toThrow(ParserError);
  });
});

describe('the label catalogue', () => {
  it('is the seller’s /music when the seller is a label, in one request', async () => {
    const fake = fakeBandcamp();
    const want: CatalogWant = { ...WANT, kind: 'label' };
    await requestCatalog(db, 'a2474777627', want, NOW);
    const queued = await getQueuedJob(db, 'catalog', 'label:a2474777627');
    if (queued?.kind !== 'catalog') throw new Error('not queued');
    expect(await runCatalogStep(context(fake), queued)).toMatchObject({ event: 'finished' });
    expect(fake.urls).toHaveLength(1);
    const plan = await requestCatalog(db, 'a2474777627', want, NOW);
    expect(plan).toMatchObject({
      catalog: { kind: 'label', label: { name: 'Peacefrog Records' }, hasUrls: true },
    });
  });

  it('finds a label by id through band_details when an artist sells the release', async () => {
    const fake = fakeBandcamp();
    fake.fetchJson.mockImplementation(async (request: BandcampRequest) => {
      fake.urls.push(request.url);
      const band = fixtureJson('band_details-label.json') as object;
      return { ...band, id: PEACEFROG, bandcamp_url: 'https://peacefrog.bandcamp.com' };
    });
    await putCatalog(db, {
      source: 'band:5',
      readAt: NOW,
      kind: 'band',
      via: 'music',
      catalog: {
        bandId: 5,
        name: 'Solo',
        url: 'https://solo.bandcamp.com',
        isLabel: false,
        releases: [],
      },
    });
    const want: CatalogWant = {
      kind: 'label',
      artist: 'Solo',
      sellerId: 5,
      sellerOrigin: 'https://solo.bandcamp.com',
      labelId: PEACEFROG,
    };
    await requestCatalog(db, 'a9', want, NOW);
    const queued = await getQueuedJob(db, 'catalog', 'label:a9');
    if (queued?.kind !== 'catalog') throw new Error('not queued');
    expect(await runCatalogStep(context(fake), queued)).toMatchObject({ event: 'continued' });
    expect(await runCatalogStep(context(fake), queued)).toMatchObject({ event: 'finished' });
    expect(fake.urls).toEqual([
      'https://bandcamp.com/api/mobile/24/band_details',
      'https://peacefrog.bandcamp.com/music',
    ]);
  });

  it('falls back to band_details for a custom-domain label, without URLs', async () => {
    const fake = fakeBandcamp();
    fake.fetchJson.mockImplementation(async (request: BandcampRequest) => {
      fake.urls.push(request.url);
      const band = fixtureJson('band_details-label.json') as object;
      return { ...band, bandcamp_url: 'https://peacefrog.example' };
    });
    const want: CatalogWant = { ...WANT, kind: 'label', sellerOrigin: null };
    await requestCatalog(db, 'a2474777627', want, NOW);
    const queued = await getQueuedJob(db, 'catalog', 'label:a2474777627');
    if (queued?.kind !== 'catalog') throw new Error('not queued');
    expect(await runCatalogStep(context(fake), queued)).toMatchObject({ event: 'finished' });
    expect(await requestCatalog(db, 'a2474777627', want, NOW)).toMatchObject({
      catalog: { label: { name: 'Peacefrog Records' }, hasUrls: false },
    });
  });
});
