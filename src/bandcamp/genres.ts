// Bandcamp's main genres by the `genre_id` collection pages carry (decisions §44). No published
// table: sampled from Bandcamp's discover API (2026-12-06) and checked against tests/fixtures
// (23 rock: CAN; 14 hip-hop/rap; 26 world). 0 is no genre; 8 was never seen.

const GENRES: Readonly<Record<number, string>> = {
  1: 'acoustic',
  2: 'alternative',
  3: 'ambient',
  4: 'blues',
  5: 'classical',
  6: 'comedy',
  7: 'country',
  9: 'devotional',
  10: 'electronic',
  11: 'experimental',
  12: 'folk',
  13: 'funk',
  14: 'hip-hop/rap',
  15: 'jazz',
  16: 'kids',
  17: 'latin',
  18: 'metal',
  19: 'pop',
  20: 'punk',
  21: 'r&b/soul',
  22: 'reggae',
  23: 'rock',
  24: 'soundtrack',
  25: 'spoken word',
  26: 'world',
  27: 'podcasts',
  28: 'audiobooks',
};

/** The genre's name as Bandcamp writes it; null for no genre or an id we don't know. */
export function genreName(id: number | null | undefined): string | null {
  return id == null ? null : (GENRES[id] ?? null);
}
