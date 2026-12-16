import { describe, expect, it } from 'vitest';
import type { BandCatalog, BandSearchHit, CatalogRelease, ItemKey } from '../bandcamp';
import type { CatalogRecord, CatalogWant } from '../shared/catalog';
import { bandSource, interleave, planArtist, planLabel, searchSource } from './catalogPlan';

let n = 0;
function release(sellerId: number, artist: string, host = `b${sellerId}`): CatalogRelease {
  n += 1;
  return {
    itemKey: `a${n}`,
    sellerId,
    title: `Title ${n}`,
    artist,
    artId: null,
    url: `https://${host}.bandcamp.com/album/t${n}`,
  };
}

function account(
  bandId: number,
  name: string,
  releases: CatalogRelease[],
  isLabel = false,
  via: 'music' | 'details' = 'music',
  url = `https://b${bandId}.bandcamp.com`,
  // Dated unless a test says not: most tests are about what comes before the dates read.
  dates: Record<ItemKey, number> | null = {},
): CatalogRecord {
  const catalog: BandCatalog = { bandId, name, url, isLabel, releases };
  const record: CatalogRecord = {
    source: bandSource(bandId),
    readAt: 0,
    kind: 'band',
    via,
    catalog,
  };
  return dates ? { ...record, dates } : record;
}

const hit = (bandId: number, name: string): BandSearchHit => ({
  bandId,
  name,
  url: `https://b${bandId}.bandcamp.com`,
  isLabel: false,
});

function docs(...records: CatalogRecord[]) {
  return new Map(records.map((record) => [record.source, record]));
}

const bands = (artist: string, hits: BandSearchHit[]): CatalogRecord => ({
  source: searchSource('band', artist),
  readAt: 0,
  kind: 'bands',
  hits,
});
const albums = (artist: string, releases: CatalogRelease[]): CatalogRecord => ({
  source: searchSource('album', artist),
  readAt: 0,
  kind: 'albums',
  releases,
});

const LABEL = 10;
const want = (patch: Partial<CatalogWant> = {}): CatalogWant => ({
  kind: 'artist',
  artist: 'Stasis',
  sellerId: LABEL,
  sellerOrigin: `https://b${LABEL}.bandcamp.com`,
  labelId: null,
  ...patch,
});

describe('planArtist', () => {
  it('asks for the seller, then both searches, then the trusted accounts, one at a time', () => {
    const seller = account(LABEL, 'Peacefrog', [release(LABEL, 'Stasis')]);
    const plan = (...d: CatalogRecord[]) => planArtist(want(), docs(...d), new Set());
    expect(plan()).toMatchObject({ state: 'pending', step: { kind: 'band', bandId: LABEL } });
    expect(plan(seller)).toMatchObject({ step: { kind: 'bands', text: 'Stasis' } });
    expect(plan(seller, bands('Stasis', []))).toMatchObject({
      step: { kind: 'albums', text: 'Stasis' },
    });
    expect(plan(seller, bands('Stasis', [hit(7, 'Stasis')]), albums('Stasis', []))).toMatchObject({
      step: { kind: 'band', bandId: 7, origin: 'https://b7.bandcamp.com' },
    });
  });

  it("trusts the seller when it's named for the artist, and reads nothing else of it", () => {
    const own = release(5, 'Stasis', 'b5');
    const result = planArtist(
      want({ sellerId: 5, sellerOrigin: 'https://b5.bandcamp.com' }),
      docs(account(5, 'stasis ', [own]), bands('Stasis', [hit(5, 'Stasis')]), albums('Stasis', [])),
      new Set(),
    );
    expect(result).toMatchObject({
      state: 'ready',
      catalog: { releases: [own], trustedBandIds: [5], ambiguous: false },
    });
  });

  it("trusts a label's roster account without the band search's help", () => {
    const roster = release(77, 'Stasis', 'roster');
    const other = release(LABEL, 'Someone Else');
    const rosterDoc = account(77, 'Stasis', [roster, release(77, 'Stasis & Friend', 'roster')]);
    const result = planArtist(
      want(),
      docs(
        account(LABEL, 'Peacefrog', [roster, other], true),
        // Three namesakes, none tied: the roster account is proven by the label, not by the search.
        bands('Stasis', [hit(1, 'Stasis'), hit(2, 'Stasis'), hit(3, 'Stasis')]),
        albums('Stasis', []),
        rosterDoc,
      ),
      new Set(),
    );
    expect(result).toMatchObject({ state: 'ready', catalog: { trustedBandIds: [77] } });
    if (result.state === 'ready' && result.catalog.kind === 'artist') {
      expect(result.catalog.releases.map((r) => r.title)).toContain(roster.title);
      expect(result.catalog.releases).toHaveLength(2);
    }
  });

  it('keeps album-search hits from other labels when the name is unambiguous', () => {
    const elsewhere = release(300, 'Stasis');
    const result = planArtist(
      want(),
      docs(
        account(LABEL, 'Peacefrog', [release(LABEL, 'Stasis')], true),
        bands('Stasis', [hit(7, 'Stasis')]),
        albums('Stasis', [elsewhere, release(301, 'Stasis & Friend')]),
        account(7, 'Stasis', []),
        account(300, 'Elsewhere', [], true, 'details'),
      ),
      new Set(),
    );
    expect(result).toMatchObject({ state: 'ready', catalog: { ambiguous: false } });
    if (result.state === 'ready' && result.catalog.kind === 'artist') {
      const keys = result.catalog.releases.map((r) => r.itemKey);
      expect(keys).toContain(elsewhere.itemKey);
      expect(keys).toHaveLength(2); // the collaboration is not the artist's exact name
      expect(result.catalog.unproven).toEqual([]);
    }
  });

  it("dates search hits from their sellers' band_details, reading each seller once", () => {
    const hit1 = release(300, 'Stasis');
    const hit2 = release(300, 'Stasis');
    const before = [
      account(LABEL, 'Peacefrog', [], true),
      bands('Stasis', [hit(7, 'Stasis')]),
      albums('Stasis', [hit1, hit2]),
      account(7, 'Stasis', []),
    ];
    expect(planArtist(want(), docs(...before), new Set())).toMatchObject({
      step: { kind: 'band', bandId: 300, origin: null },
    });
    const undated = account(300, 'Elsewhere', [], true, 'music', undefined, null);
    expect(planArtist(want(), docs(...before, undated), new Set())).toMatchObject({
      step: { kind: 'dates', bandId: 300 },
    });
    const dated = account(300, 'Elsewhere', [], true, 'details', undefined, { [hit1.itemKey]: 9 });
    expect(planArtist(want(), docs(...before, dated), new Set())).toMatchObject({
      state: 'ready',
      catalog: { dates: { [hit1.itemKey]: 9 } },
    });
  });

  describe('with several accounts named alike', () => {
    const own = release(LABEL, 'Stasis');
    const elsewhere = release(300, 'Stasis');
    const namesakes = [hit(1, 'Stasis'), hit(2, 'Stasis'), hit(3, 'Stasis')];
    const seller = account(LABEL, 'Peacefrog', [own, release(LABEL, 'Neil')], true);
    const run = (tied: number[], ...extra: CatalogRecord[]) =>
      planArtist(
        want(),
        docs(seller, bands('Stasis', namesakes), albums('Stasis', [own, elsewhere]), ...extra),
        new Set(tied),
      );

    it('shows only what ties to this artist, and the rest as unproven', () => {
      const result = run([]);
      expect(result).toMatchObject({
        state: 'ready',
        catalog: { ambiguous: true, trustedBandIds: [], releases: [own], unproven: [elsewhere] },
      });
    });

    it('trusts the namesake our data ties to this artist', () => {
      const pendingResult = run([2]);
      expect(pendingResult).toMatchObject({ state: 'pending', step: { kind: 'band', bandId: 2 } });
      const tied = run([2], account(2, 'Stasis', [release(2, 'Stasis')]));
      expect(tied).toMatchObject({
        state: 'ready',
        catalog: { ambiguous: true, trustedBandIds: [2] },
      });
    });

    it('keeps a hit sold by the current seller', () => {
      const result = planArtist(
        want(),
        docs(seller, bands('Stasis', namesakes), albums('Stasis', [own])),
        new Set(),
      );
      expect(result).toMatchObject({ catalog: { releases: [own], unproven: [] } });
    });
  });

  it("reads each account's release dates after its /music, and merges them", () => {
    const own = release(5, 'Stasis', 'b5');
    const w = want({ sellerId: 5, sellerOrigin: 'https://b5.bandcamp.com' });
    const searches = [bands('Stasis', [hit(5, 'Stasis')]), albums('Stasis', [])];
    const undated = account(5, 'Stasis', [own], false, 'music', undefined, null);
    expect(planArtist(w, docs(undated, ...searches), new Set())).toMatchObject({
      step: { kind: 'dates', bandId: 5 },
    });
    const dated = account(5, 'Stasis', [own], false, 'music', undefined, { [own.itemKey]: 7 });
    expect(planArtist(w, docs(dated, ...searches), new Set())).toMatchObject({
      catalog: { dates: { [own.itemKey]: 7 } },
    });
  });

  it("keeps only the artist's own releases from their account, collaborations included", () => {
    const solo = release(5, 'Stasis', 'b5');
    const collab = release(5, 'Neil & Stasis', 'b5');
    const guest = release(5, 'Somebody Else', 'b5');
    const result = planArtist(
      want({ sellerId: 5, sellerOrigin: 'https://b5.bandcamp.com' }),
      docs(
        account(5, 'Stasis', [solo, collab, guest]),
        bands('Stasis', [hit(5, 'Stasis')]),
        albums('Stasis', []),
      ),
      new Set(),
    );
    expect(result).toMatchObject({ catalog: { releases: [solo, collab] } });
  });

  it("orders the accounts' pages by position, the artist's own first", () => {
    const roster = release(77, 'Stasis', 'roster');
    const onLabel = release(LABEL, 'Stasis');
    const result = planArtist(
      want(),
      docs(
        account(LABEL, 'Peacefrog', [onLabel, roster], true),
        bands('Stasis', []),
        albums('Stasis', []),
        account(77, 'Stasis', [roster, release(77, 'Stasis', 'roster')]),
      ),
      new Set(),
    );
    if (result.state !== 'ready' || result.catalog.kind !== 'artist') throw new Error('not ready');
    expect(result.catalog.pageOrder.slice(0, 2)).toEqual([roster.itemKey, onLabel.itemKey]);
  });

  it('reads a custom-domain account through band_details and stops there', () => {
    const details = account(LABEL, 'Stasis', [], false, 'details', 'https://stasis.example');
    const w = want({ sellerOrigin: null });
    expect(planArtist(w, docs(), new Set())).toMatchObject({
      step: { kind: 'band', bandId: LABEL, origin: null },
    });
    expect(planArtist(w, docs(details), new Set())).toMatchObject({ step: { kind: 'bands' } });
  });
});

describe('planLabel', () => {
  const w = (patch: Partial<CatalogWant> = {}) => want({ kind: 'label', ...patch });

  it("is the seller's catalogue when the seller is a label", () => {
    const releases = [release(LABEL, 'A'), release(77, 'B')];
    const result = planLabel(w(), docs(account(LABEL, 'Peacefrog', releases, true)));
    expect(result).toMatchObject({
      state: 'ready',
      catalog: { label: { bandId: LABEL, name: 'Peacefrog' }, releases, hasUrls: true },
    });
  });

  it('knows a label by several artists even without the flag', () => {
    const releases = [release(LABEL, 'A'), release(LABEL, 'B')];
    const result = planLabel(w(), docs(account(LABEL, 'Some Imprint', releases)));
    expect(result).toMatchObject({ catalog: { label: { bandId: LABEL } } });
  });

  it("reads the release's label when an artist sells it", () => {
    const artistDoc = account(LABEL, 'Stasis', [release(LABEL, 'Stasis')]);
    expect(planLabel(w({ labelId: 99 }), docs(artistDoc))).toMatchObject({
      state: 'pending',
      step: { kind: 'band', bandId: 99, origin: null },
    });
    const labelDoc = account(99, 'City Slang', [release(99, 'X'), release(5, 'Y')], true);
    expect(planLabel(w({ labelId: 99 }), docs(artistDoc, labelDoc))).toMatchObject({
      catalog: { label: { bandId: 99, name: 'City Slang' } },
    });
  });

  it('upgrades a label found by band_details to its /music', () => {
    const artistDoc = account(LABEL, 'Stasis', [release(LABEL, 'Stasis')]);
    const found = account(99, 'City Slang', [], true, 'details');
    expect(planLabel(w({ labelId: 99 }), docs(artistDoc, found))).toMatchObject({
      step: { kind: 'band', bandId: 99, origin: 'https://b99.bandcamp.com' },
    });
  });

  it('has no label for a self-released album', () => {
    const artistDoc = account(LABEL, 'Stasis', [release(LABEL, 'Stasis')]);
    expect(planLabel(w(), docs(artistDoc))).toMatchObject({
      state: 'ready',
      catalog: { label: null, releases: [] },
    });
  });

  it("treats the artist's own account as no label, even with guests on its /music", () => {
    const own = account(LABEL, 'Stasis', [release(LABEL, 'Stasis'), release(LABEL, 'Guest')]);
    expect(planLabel(w(), docs(own))).toMatchObject({ catalog: { label: null } });
    expect(planLabel(w({ labelId: 99 }), docs(own))).toMatchObject({
      step: { kind: 'band', bandId: 99 },
    });
  });

  it("reads the label's release dates before answering", () => {
    const releases = [release(LABEL, 'A'), release(77, 'B')];
    const undated = account(LABEL, 'Peacefrog', releases, true, 'music', undefined, null);
    expect(planLabel(w(), docs(undated))).toMatchObject({ step: { kind: 'dates', bandId: LABEL } });
  });

  it('marks a custom-domain label as without URLs', () => {
    const details = account(
      LABEL,
      'Imprint',
      [release(LABEL, 'A')],
      true,
      'details',
      'https://imprint.example',
    );
    expect(planLabel(w({ sellerOrigin: null }), docs(details))).toMatchObject({
      catalog: { hasUrls: false },
    });
  });
});

describe('interleave', () => {
  it("takes each list's first, then each one's second, once each", () => {
    expect(
      interleave([
        ['a1', 'a2', 'a3'],
        ['a9', 'a1'],
      ]),
    ).toEqual(['a1', 'a9', 'a2', 'a3']);
  });
});
