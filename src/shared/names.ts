/** How names are compared across Bandcamp accounts: NFKC, lowercase, whitespace collapsed; accents kept. */
export function normalizeName(name: string): string {
  return name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}
