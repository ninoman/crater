import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureJson, fixtureText } from '../../../tests/fixtures';
import type { BandcampRequest } from '../../bandcamp';
import { BandcampApiError } from '../../bandcamp';
import {
  CraterDb,
  enqueue,
  getItem,
  getQueuedJob,
  nextJob,
  putCatalog,
  putItems,
  type CatalogJob,
} from '../../db';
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
/** Sells one of Neil's releases, found only by the album search. */
const MORD = 2701270179;
const MISSING_YOU = 'a3841477979';
/** The labels other than Peacefrog and Neil's own that the album search finds him on. */
const HIT_SELLERS = 10;
/** Every read the artist catalogue takes: Peacefrog, 2 searches, Neil, 2 dates, the hit sellers. */
const READS = 6 + HIT_SELLERS;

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

/** band_details for whichever band the request names: the dates read after a /music page. */
function bandDetails(request: BandcampRequest) {
  const { band_id } = JSON.parse(request.init.body as string) as { band_id: number };
  const label = fixtureJson('band_details-label.json') as { discography: object[] };
  const discography =
    band_id === MORD
      ? [
          {
            item_id: 3841477979,
            item_type: 'album',
            artist_name: 'Neil Landstrumm',
            band_name: 'Mord',
            title: 'Missing You EP',
            release_date: '01 Dec 2026 00:00:00 GMT',
            band_id: MORD,
          },
        ]
      : label.discography;
  return { ...label, id: band_id, discography };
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
    if (request.url.endsWith('band_details')) return bandDetails(request);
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
    for (let run = 0; run < READS; run += 1) {
      const before = fake.urls.length;
      const result = await runCatalogStep(context(fake), queued);
      expect(fake.urls.length - before).toBe(1);
      results.push(result.event);
      if (result.next) queued = { ...queued, cursor: result.next.cursor } as CatalogJob;
    }
    expect(results).toEqual([...Array(READS - 1).fill('continued'), 'finished']);
    expect(fake.urls).toEqual([
      'https://peacefrog.bandcamp.com/music',
      'https://bandcamp.com/api/bcsearch_public_api/1/autocomplete_elastic',
      'https://bandcamp.com/api/bcsearch_public_api/1/autocomplete_elastic',
      'https://neillandstrumm.bandcamp.com/music',
      // Release dates, which /music lacks (decisions §60): Neil's account, then Peacefrog's,
      // then each label a search hit is sold from (decisions §62).
      ...Array(2 + HIT_SELLERS).fill('https://bandcamp.com/api/mobile/24/band_details'),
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
    for (let run = 0; run < READS; run += 1) await runCatalogStep(context(fake), queued);
    await db.queue.clear();
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(await db.queue.count()).toBe(0);
  });

  it('reads again once a read is a week old', async () => {
    const fake = fakeBandcamp();
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    const queued = await job();
    for (let run = 0; run < READS; run += 1) await runCatalogStep(context(fake), queued);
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
    for (let run = 0; run < READS; run += 1) await runCatalogStep(context(fake), queued);
    fake.urls.length = 0;
    expect(await runCatalogStep(context(fake), queued)).toMatchObject({
      next: null,
      event: 'finished',
    });
    expect(fake.urls).toEqual([]);
  });

  it("dates a search hit from its seller's band_details, on the item too (decisions §62)", async () => {
    const fake = fakeBandcamp();
    await putItems(db, [
      {
        itemKey: MISSING_YOU,
        albumKey: null,
        title: 'Missing You EP',
        artist: 'Neil Landstrumm',
        bandId: MORD,
        label: null,
        labelId: null,
        url: 'https://mord.bandcamp.com/album/missing-you-ep',
        artId: null,
        tags: [],
        supporterCount: null,
        compilation: false,
      },
    ]);
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    const queued = await job();
    for (let run = 0; run < READS; run += 1) await runCatalogStep(context(fake), queued);
    const december = Date.UTC(2026, 11, 1);
    expect(await requestCatalog(db, 'a2474777627', WANT, NOW)).toMatchObject({
      state: 'ready',
      catalog: { dates: { [MISSING_YOU]: december } },
    });
    expect((await getItem(db, MISSING_YOU))?.releaseDate).toBe(december);
  });

  /** Runs the job until it finishes (or `cap` runs), returning how many runs it took. */
  async function runAll(fake: ReturnType<typeof fakeBandcamp>, cap = 40) {
    let queued = await job();
    for (let run = 1; run <= cap; run += 1) {
      const result = await runCatalogStep(context(fake), queued);
      if (!result.next) return run;
      queued = { ...queued, cursor: result.next.cursor } as CatalogJob;
    }
    throw new Error('never finished');
  }

  it("reads the artist's account through band_details when its /music is a release page", async () => {
    // Bandcamp sends /music on to the release on accounts like this (decisions §62).
    const fake = fakeBandcamp({
      'https://neillandstrumm.bandcamp.com/music': fixtureText('album-page.html'),
    });
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    await runAll(fake);
    expect(fake.urls.filter((url) => url.includes('/music'))).toHaveLength(2);
    const plan = await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(plan).toMatchObject({ state: 'ready', catalog: { trustedBandIds: [NEIL] } });
    // Its search hits still list it, with URLs.
    if (plan.state === 'ready' && plan.catalog.kind === 'artist') {
      expect(plan.catalog.releases.some((r) => r.sellerId === NEIL && r.url)).toBe(true);
    }
  });

  it('goes on without a label whose band_details it cannot read, its rows undated', async () => {
    const fake = fakeBandcamp();
    const answer = fake.fetchJson.getMockImplementation();
    fake.fetchJson.mockImplementation(async (request: BandcampRequest) => {
      const body = request.init.body as string;
      if (body.includes(String(MORD))) {
        fake.urls.push(request.url);
        return fixtureJson('band_details-unknown.json');
      }
      return answer?.(request);
    });
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(await runAll(fake)).toBe(READS);
    const plan = await requestCatalog(db, 'a2474777627', WANT, NOW);
    expect(plan).toMatchObject({ state: 'ready' });
    if (plan.state === 'ready' && plan.catalog.kind === 'artist') {
      expect(plan.catalog.releases.map((r) => r.itemKey)).toContain(MISSING_YOU);
      expect(plan.catalog.dates[MISSING_YOU]).toBeUndefined();
    }
  });

  it('falls back to band_details when the seller’s /music is another account’s', async () => {
    const fake = fakeBandcamp({
      'https://peacefrog.bandcamp.com/music': musicPage(1, 'Other', 'other', []),
    });
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    await runCatalogStep(context(fake), await job());
    expect(await requestCatalog(db, 'a2474777627', WANT, NOW)).toMatchObject({
      step: { kind: 'band', bandId: PEACEFROG, origin: null },
    });
  });

  it('fails when the seller can be read neither way', async () => {
    const fake = fakeBandcamp({
      'https://peacefrog.bandcamp.com/music': musicPage(1, 'Other', 'other', []),
    });
    fake.fetchJson.mockImplementation(async () => fixtureJson('band_details-unknown.json'));
    await requestCatalog(db, 'a2474777627', WANT, NOW);
    await runCatalogStep(context(fake), await job());
    await expect(runCatalogStep(context(fake), await job())).rejects.toThrow(BandcampApiError);
  });
});

describe('the label catalogue', () => {
  it('is the seller’s /music and its dates when the seller is a label, in two requests', async () => {
    const fake = fakeBandcamp();
    await putItems(db, [
      {
        itemKey: 'a376626074',
        albumKey: null,
        title: 'CAUSE & EFFECT VOL.1',
        artist: 'Michael J. Blood',
        bandId: 885044373,
        label: null,
        labelId: null,
        url: 'https://mjblood.bandcamp.com/album/cause-effect-vol-1',
        artId: null,
        tags: [],
        supporterCount: null,
        compilation: false,
      },
    ]);
    const want: CatalogWant = { ...WANT, kind: 'label' };
    await requestCatalog(db, 'a2474777627', want, NOW);
    const queued = await getQueuedJob(db, 'catalog', 'label:a2474777627');
    if (queued?.kind !== 'catalog') throw new Error('not queued');
    expect(await runCatalogStep(context(fake), queued)).toMatchObject({ event: 'continued' });
    expect(await runCatalogStep(context(fake), queued)).toMatchObject({ event: 'finished' });
    expect(fake.urls).toHaveLength(2);
    // The dates read also lands on items we already have (decisions §61).
    expect((await getItem(db, 'a376626074'))?.releaseDate).toBe(Date.UTC(2026, 9, 23));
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
