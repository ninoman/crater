import { parseItemKey } from '../../bandcamp';
import type { CatalogRow } from '../../shared/catalog';

/** How the Artist and Label tabs order their rows (decisions §60). */
export type CatalogOrder = 'best' | 'latest';

export const CATALOG_ORDERS: readonly { value: CatalogOrder; label: string }[] = [
  { value: 'best', label: 'Best match' },
  { value: 'latest', label: 'Latest' },
];

export const isCatalogOrder = (value: unknown): value is CatalogOrder =>
  value === 'best' || value === 'latest';

/**
 * The worker's ranking, or newest release date first (decisions §60). Releases with no date
 * (search-only, or missing from band_details) follow in page order, then newest upload first.
 */
export function sortCatalogRows(
  rows: readonly CatalogRow[],
  order: CatalogOrder,
): readonly CatalogRow[] {
  if (order === 'best') return rows;
  return [...rows].sort(
    (a, b) =>
      (b.releasedAt ?? Number.NEGATIVE_INFINITY) - (a.releasedAt ?? Number.NEGATIVE_INFINITY) ||
      (a.pageRank ?? Number.POSITIVE_INFINITY) - (b.pageRank ?? Number.POSITIVE_INFINITY) ||
      parseItemKey(b.matchKey).tralbumId - parseItemKey(a.matchKey).tralbumId,
  );
}
