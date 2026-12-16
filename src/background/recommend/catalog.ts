// Ranks an artist's or label's catalogue for one release and dresses it for the tab (decisions §60).

import { artUrl, keyToNumber, type CatalogRelease, type ItemKey } from '../../bandcamp';
import {
  gatherAlsoBought,
  getCompilations,
  getDisplayItems,
  getOwnerCounts,
  releaseUrlHost,
  type CraterDb,
  type ItemRecord,
} from '../../db';
import { crateMateBoosts } from '../../scoring/alsoBought';
import { type RankedCatalogEntry, rankCatalog } from '../../scoring/catalog';
import { exclusions } from '../../scoring/exclusions';
import { supporters } from '../../scoring/weights';
import {
  type ArtistCatalog,
  type CatalogReason,
  type CatalogRow,
  type LabelCatalog,
  newestFirst,
} from '../../shared/catalog';
import { loadHideScopes } from './hideScopes';

export interface CatalogOptions {
  /** On a track page, count the album's buyers too (decisions §17). */
  albumBuyers: boolean;
  /** Down-weight compilations among tier 1 (decisions §17). */
  ignoreCompilations: boolean;
  /** Who sells the open release: no "on <host>" badge for the page you're on (decisions §60). */
  pageSellerId: number;
}

interface Candidate {
  matchKey: ItemKey;
  release: CatalogRelease;
  stored: ItemRecord | undefined;
  needsBuyers: boolean;
  pageRank: number | null;
  releasedAt: number | null;
}

export async function computeCatalogRows(
  db: CraterDb,
  releaseKey: ItemKey,
  catalog: ArtistCatalog | LabelCatalog,
  meFanId: number | null,
  { albumBuyers, ignoreCompilations, pageSellerId }: CatalogOptions,
): Promise<CatalogRow[]> {
  const data = await gatherAlsoBought(db, releaseKey, meFanId, albumBuyers);
  // Owned and wishlisted releases stay: it's a discography. Only hides and this release go.
  const excluded = exclusions([], data.hidden, { release: data.matchKey });
  const candidates = await foldCandidates(db, catalog).then((all) =>
    all
      .toSorted(newestFirst)
      .filter(
        (c) =>
          !excluded.ids.has(keyToNumber(c.matchKey)) &&
          excluded.allows({ bandId: c.release.sellerId, labelId: c.stored?.labelId ?? null }),
      ),
  );

  const ids = candidates.map((c) => keyToNumber(c.matchKey));
  const [owners, compilations] = await Promise.all([
    getOwnerCounts(db, ids),
    ignoreCompilations ? getCompilations(db, ids) : new Set<number>(),
  ]);
  const ranked = rankCatalog(
    candidates.map((c, i) => {
      const id = ids[i] as number;
      return {
        id,
        owners: supporters([c.stored?.supporterCount], owners.get(id) ?? 0),
        needsBuyers: c.needsBuyers,
      };
    }),
    {
      supporters: data.supporters,
      basis: {
        supporters: data.supporters.reduce((sum, s) => sum + s.weight, 0),
        population: data.population,
      },
      boosts: crateMateBoosts(data.crateMateSupporters, data.bestCrateMateScore),
      compilations,
    },
  );

  const byId = new Map(candidates.map((c, i) => [ids[i] as number, c]));
  const shown = ranked.flatMap((entry) => {
    const c = byId.get(entry.id);
    // shortcut: a custom-domain label's row we've never stored has no URL to open or play, so
    // it's left out; resolve it through tralbum_details if such labels turn out common.
    const url = c?.release.url ?? c?.stored?.url;
    return c && url ? [{ entry, c, url }] : [];
  });
  const scopes = await loadHideScopes(
    db,
    new Map(
      shown.map(({ c, url }) => [
        c.matchKey,
        {
          bandId: c.release.sellerId,
          labelId: c.stored?.labelId ?? null,
          label: c.stored?.label ?? null,
          artist: c.release.artist,
          url,
        },
      ]),
    ),
  );
  const owned = new Set(
    data.mine.filter((row) => row.source === 'collection').map((row) => row.matchKey),
  );
  const trusted =
    catalog.kind === 'artist' ? new Set([...catalog.trustedBandIds, pageSellerId]) : null;
  return shown.flatMap(({ entry, c, url }) => {
    const hide = scopes.get(c.matchKey);
    if (!hide) return [];
    return [
      {
        matchKey: c.matchKey,
        title: c.release.title,
        artist: c.release.artist,
        label: catalog.kind === 'label' ? (catalog.label?.name ?? null) : (c.stored?.label ?? null),
        url,
        coverUrl: c.release.artId === null ? null : artUrl(c.release.artId),
        reason: reasonFor(entry),
        soldOn: trusted && !trusted.has(c.release.sellerId) ? releaseUrlHost(url) : null,
        owned: owned.has(c.matchKey),
        heard: data.heard.has(c.matchKey),
        hide,
        pageRank: c.pageRank,
        releasedAt: c.releasedAt,
      },
    ];
  });
}

/** Album tracks fold into their album (decisions §3.8); the first of a matchKey wins. */
async function foldCandidates(
  db: CraterDb,
  catalog: ArtistCatalog | LabelCatalog,
): Promise<Candidate[]> {
  const all = [
    ...catalog.releases.map((release) => ({ release, needsBuyers: false })),
    ...(catalog.kind === 'artist'
      ? catalog.unproven.map((release) => ({ release, needsBuyers: true }))
      : []),
  ];
  const stored = await getDisplayItems(
    db,
    all.map(({ release }) => release.itemKey),
  );
  const pageRank = new Map(catalog.pageOrder.map((key, i) => [key, i]));
  const seen = new Set<ItemKey>();
  return all.flatMap(({ release, needsBuyers }) => {
    const record = stored.get(release.itemKey);
    const matchKey = record?.albumKey ?? release.itemKey;
    if (seen.has(matchKey)) return [];
    seen.add(matchKey);
    return [
      {
        matchKey,
        release,
        stored: record,
        needsBuyers,
        pageRank: pageRank.get(release.itemKey) ?? pageRank.get(matchKey) ?? null,
        // The catalogue's band_details date, else one we kept on the item (decisions §61).
        releasedAt:
          catalog.dates[release.itemKey] ?? catalog.dates[matchKey] ?? record?.releaseDate ?? null,
      },
    ];
  });
}

function reasonFor(entry: RankedCatalogEntry): CatalogReason {
  switch (entry.tier) {
    case 'bought':
      return { kind: 'bought', owners: entry.co, crateMates: entry.crateMates };
    case 'owners':
      return { kind: 'owners', owners: entry.owners };
    case 'unscanned':
      return { kind: 'unscanned' };
  }
}
