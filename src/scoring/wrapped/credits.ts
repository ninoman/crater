// Turns creditedArtists' names into stable artist groups across the collection: name variants
// merge, and an artist's own band account wins over the string (research wrapped-content §1b).

import { artistKey, creditedArtists, isCompilation } from '../../bandcamp';
import type { WrappedRelease } from '../../shared/wrapped';
import type { WrappedFollow, WrappedItem } from './types';

export interface CreditedArtist {
  /** `band:<id>` when the artist has their own account, else `name:<artistKey>`. */
  key: string;
  bandId: number | null;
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

  const names = new Map<string, string[]>();
  const memo = new Map<string, { artists: CreditedArtist[]; names: string[] }>();
  const credit = (item: WrappedItem) => {
    const cached = memo.get(item.itemKey);
    if (cached) return cached;
    const result = creditedArtists(item, item.sellerIsLabel, known);
    const credited = result.kind === 'label' ? [] : result.names;
    const artists = credited.map((name) => {
      const bandId = ownAccount.get(artistKey(name)) ?? null;
      return { key: bandId === null ? `name:${artistKey(name)}` : `band:${bandId}`, bandId };
    });
    const entry = { artists, names: credited };
    memo.set(item.itemKey, entry);
    return entry;
  };
  for (const item of buys) {
    const { artists, names: spelled } = credit(item);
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
