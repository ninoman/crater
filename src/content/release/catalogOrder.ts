import { type CatalogRow, newestFirst } from '../../shared/catalog';

/** How the Artist and Label tabs order their rows (decisions §60). */
export type CatalogOrder = 'best' | 'latest';

export const CATALOG_ORDERS: readonly { value: CatalogOrder; label: string }[] = [
  { value: 'best', label: 'Best match' },
  { value: 'latest', label: 'Latest' },
];

export const isCatalogOrder = (value: unknown): value is CatalogOrder =>
  value === 'best' || value === 'latest';

/** The worker's ranking, or newest release date first (decisions §60, §62). */
export function sortCatalogRows(
  rows: readonly CatalogRow[],
  order: CatalogOrder,
): readonly CatalogRow[] {
  return order === 'best' ? rows : [...rows].sort(newestFirst);
}
