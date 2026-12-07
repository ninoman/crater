// Turns creditedArtists' names into stable artist groups across the collection: name variants
// merge, and an artist's own band account wins over the string (research wrapped-content §1b).

import { artistKey, creditedArtists, isCompilation, memberNames } from '../../bandcamp';
import type { WrappedRelease } from '../../shared/wrapped';
import type { WrappedFollow, WrappedItem } from './types';

export interface CreditedArtist {
  /** `band:<id>` when the artist has their own account, else `name:<artistKey>`. */
  key: string;
  bandId: number | null;
  /** Credited through a duo's line (D48), not named on it: it doesn't share the duo's money. */
  member: boolean;
}

export interface Credits {
  /** Empty for a whole compilation, which credits its label. */
  artistsOf(item: WrappedItem): CreditedArtist[];
  /** The spelling bought most often. */
  nameOf(key: string): string;
  release(item: WrappedItem): WrappedRelease;
}

export function buildCredits(
  buys: readonly WrappedItem[],
  follows: readonly WrappedFollow[],
): Credits {
  const ownLine = (item: WrappedItem) =>
    !item.sellerIsLabel && !isCompilation({ artist: item.artist, title: item.title });
  const known = new Set<string>();
  const ownAccount = new Map<string, number>();
  for (const item of buys) {
    if (!ownLine(item)) continue;
    known.add(artistKey(item.artist));
    ownAccount.set(artistKey(item.artist), item.bandId);
  }
  for (const follow of follows) if (follow.kind === 'band') known.add(artistKey(follow.name));

  const keyOf = (name: string) => {
    const bandId = ownAccount.get(artistKey(name)) ?? null;
    return { key: bandId === null ? `name:${artistKey(name)}` : `band:${bandId}`, bandId };
  };
  const lines = new Map<string, string[]>();
  const lineOf = (item: WrappedItem) => {
    const cached = lines.get(item.itemKey);
    if (cached) return cached;
    const result = creditedArtists(item, item.sellerIsLabel, known);
    const credited = result.kind === 'label' ? [] : result.names;
    lines.set(item.itemKey, credited);
    return credited;
  };
  // A duo's member counts too (D48), when that member is an artist you have solo somewhere.
  const solo = new Set(known);
  for (const item of buys)
    for (const name of lineOf(item)) if (memberNames(name).length === 0) solo.add(artistKey(name));

  const names = new Map<string, string[]>();
  const memo = new Map<string, { artists: CreditedArtist[]; names: string[]; spelled: string[] }>();
  const credit = (item: WrappedItem) => {
    const cached = memo.get(item.itemKey);
    if (cached) return cached;
    const credited = lineOf(item);
    const artists = credited.map((name) => ({ ...keyOf(name), member: false }));
    const spelled = [...credited];
    for (const name of credited) {
      for (const part of memberNames(name)) {
        const { key, bandId } = keyOf(part);
        if (!solo.has(artistKey(part)) || artists.some((a) => a.key === key)) continue;
        artists.push({ key, bandId, member: true });
        spelled.push(part);
      }
    }
    const entry = { artists, names: credited, spelled };
    memo.set(item.itemKey, entry);
    return entry;
  };
  for (const item of buys) {
    const { artists, spelled } = credit(item);
    artists.forEach(({ key }, i) => {
      const list = names.get(key) ?? [];
      list.push(spelled[i] ?? '');
      names.set(key, list);
    });
  }

  return {
    artistsOf: (item) => credit(item).artists,
    nameOf: (key) => mostCommon(names.get(key) ?? []) ?? key.replace(/^\w+:/, ''),
    release: (item) => {
      const spelled = credit(item).names;
      return {
        itemKey: item.itemKey,
        title: item.title,
        artist: spelled.length > 0 ? spelled.join(' & ') : item.artist,
        url: item.url,
        artId: item.artId,
      };
    },
  };
}

function mostCommon(values: readonly string[]): string | undefined {
  const counts = new Map<string, number>();
  let best: string | undefined;
  for (const value of values) {
    const count = (counts.get(value) ?? 0) + 1;
    counts.set(value, count);
    if (best === undefined || count > (counts.get(best) ?? 0)) best = value;
  }
  return best;
}
