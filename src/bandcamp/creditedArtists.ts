// Who made a release you bought, when Bandcamp's artist line names the label instead: title
// conventions, splits and name variants (decisions §44, research wrapped-content §1b). Pure.

import { isVariousArtists } from './compilation';
import type { ItemKey } from './types';

export interface CreditableItem {
  itemKey: ItemKey;
  title: string;
  /** Bandcamp's artist line (`band_name`). */
  artist: string;
  /** The D17 flag. */
  compilation: boolean;
}

/** A whole compilation credits its label, so one sampler can't flood the top artists. */
export type ArtistCredit = { kind: 'label' } | { kind: 'artists'; names: string[] };

/** "B1 - ", "A2 - ", "01. ", "3 - ": a position before the artist on label releases. */
const POSITION = /^(?:[A-H]\d{1,2}|\d{1,3})(?:\.|\s+[-–—])\s+/;
const SPACED_DASH = /\s+[-–—]\s+/;
/** Guests are too thin to rank on: only the lead artist is credited. */
const FEATURING = /\s*[([]?\s*\b(?:feat\.?|ft\.?|featuring|with)\s+.*$/i;
const SPLIT = /\s*(?:&|,|\/|\bx\b|\bvs\.?)\s*/i;

/**
 * The key an artist's name variants share: "P.O.B" and "POB", "The Field" and "Field",
 * "Boyd and POB" and "Boyd & POB".
 */
export function artistKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, '');
}

function leadArtist(line: string): string {
  return line.replace(FEATURING, '').trim() || line.trim();
}

/** "A & B" credits both, but only when each part is an artist you know, so duos stay whole. */
function splitArtists(line: string, knownArtists: ReadonlySet<string>): string[] {
  const parts = line
    .split(SPLIT)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > 1 && parts.every((part) => knownArtists.has(artistKey(part)))) return parts;
  return [line];
}

/** The parts of a duo's name ("A & B" → A, B); empty for a single name. */
export function memberNames(name: string): string[] {
  const parts = name
    .split(SPLIT)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : [];
}

/** The artist in "Artist - Title", after any position code; null when there's none. */
function titleArtist(title: string): string | null {
  const parts = title.replace(POSITION, '').split(SPACED_DASH);
  return parts.length > 1 && parts[0] ? parts[0].trim() : null;
}

/**
 * The artists to credit for an item. The title is only read when the artist line can't be the
 * artist: sold from a label's own account (`sellerIsLabel`), or a various-artists line. On a
 * one-artist account "IL-6 - Lhasa" may be a catalogue code, so the line stands.
 * `knownArtists` holds the `artistKey`s of artists in your collection and bands you follow.
 */
export function creditedArtists(
  item: CreditableItem,
  sellerIsLabel: boolean,
  knownArtists: ReadonlySet<string>,
): ArtistCredit {
  const various = isVariousArtists(item.artist);
  const isAlbum = item.itemKey.startsWith('a');
  if (isAlbum && (item.compilation || various)) return { kind: 'label' };

  let line = item.artist;
  if (sellerIsLabel || various || item.compilation) {
    const fromTitle = titleArtist(item.title);
    const lineKey = artistKey(item.artist);
    // "Weirdvin - Morphing" by "Weirdvin / Edvin Wikner": the line already names them.
    const inLine = fromTitle !== null && lineKey.includes(artistKey(fromTitle));
    if (fromTitle !== null && !inLine) line = fromTitle;
    else if (various) return { kind: 'label' };
  }
  return { kind: 'artists', names: splitArtists(leadArtist(line), knownArtists) };
}
