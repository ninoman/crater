// Maps the stored rows of a Wrapped year into the scorers' input. Pure: hidden releases, artists
// and labels (decisions §22) are dropped here, as the scorers expect.

import { fanPageUrl, genreName, type ItemKey, matchKey } from '../../bandcamp';
import type { HiddenSets, ItemRecord, OwnershipRecord, WrappedRows } from '../../db';
import { RATES } from '../../scoring/wrapped/rates';
import type {
  WrappedFollowRelease,
  WrappedInput,
  WrappedItem,
  WrappedPurchase,
} from '../../scoring/wrapped/types';

export interface WrappedClock {
  year: number;
  now: number;
  timeZone: string;
}

function isHidden(
  hidden: HiddenSets,
  key: ItemKey,
  bandIds: readonly (number | null | undefined)[],
): boolean {
  return (
    hidden.releases.has(key) ||
    bandIds.some((id) => id != null && (hidden.bands.has(id) || hidden.labels.has(id)))
  );
}

/** Label names by selling account: what your Purchases page and follows call them. */
function sellerNames(rows: WrappedRows): Map<number, string> {
  const names = new Map<number, string>();
  for (const follow of rows.follows) if (follow.kind === 'band') names.set(follow.id, follow.name);
  for (const purchase of rows.purchases) names.set(purchase.sellerBandId, purchase.sellerName);
  return names;
}

function toItem(
  row: OwnershipRecord,
  item: ItemRecord,
  sellerIsLabel: boolean,
  names: ReadonlyMap<number, string>,
): WrappedItem {
  const sellerName = sellerIsLabel ? (names.get(item.bandId) ?? item.label) : null;
  return {
    itemKey: item.itemKey,
    matchKey: row.matchKey,
    title: item.title,
    artist: item.artist,
    bandId: item.bandId,
    sellerIsLabel,
    label:
      item.label && item.labelId !== null
        ? { id: item.labelId, name: item.label }
        : sellerName
          ? { id: item.bandId, name: sellerName }
          : null,
    url: item.url,
    artId: item.artId,
    tags: item.tags.map((tag) => tag.toLowerCase()),
    supporterCount: item.supporterCount,
    compilation: item.compilation,
    genre: genreName(item.genreId),
    // An undated row is an old one: it counts as bought before this year.
    addedAt: row.addedAt ?? 0,
  };
}

function toPurchases(rows: WrappedRows): WrappedPurchase[] {
  return rows.purchases.flatMap((purchase): WrappedPurchase[] => {
    // `other` lines (e.g. a fan club fee) aren't a kind any slide counts.
    if (purchase.kind === 'other') return [];
    const item = purchase.itemKey ? rows.items.get(purchase.itemKey) : undefined;
    const key = item ? matchKey(item) : purchase.itemKey;
    if (key && isHidden(rows.hidden, key, [purchase.sellerBandId, item?.labelId])) return [];
    return [
      {
        itemKey: purchase.itemKey,
        kind: purchase.kind,
        paid: purchase.paid,
        currency: purchase.currency,
        paidAt: purchase.paidAt,
        sellerBandId: purchase.sellerBandId,
        sellerName: purchase.sellerName,
        refunded: purchase.refunded,
      },
    ];
  });
}

function toFollowReleases(rows: WrappedRows): WrappedFollowRelease[] {
  return rows.followReleases.flatMap((release) => {
    const key = release.albumKey ?? release.itemKey;
    if (!release.url || isHidden(rows.hidden, key, [release.bandId, release.sellerId])) return [];
    return [
      {
        release: {
          itemKey: release.itemKey,
          title: release.title,
          artist: release.artist,
          url: release.url,
          artId: release.artId,
        },
        matchKey: key,
        bandId: release.bandId,
        releasedAt: release.releasedAt ?? release.firstSeenAt,
      },
    ];
  });
}

export function toWrappedInput(rows: WrappedRows, clock: WrappedClock): WrappedInput {
  const names = sellerNames(rows);
  // In January the year is over: what you added or a follow released since isn't part of it.
  const yearEnd = new Date(clock.year + 1, 0, 1).getTime();
  const buys: WrappedItem[] = [];
  const wishlist: WrappedItem[] = [];
  for (const row of rows.own) {
    const item = rows.items.get(row.itemKey);
    if (!item || isHidden(rows.hidden, row.matchKey, [item.bandId, item.labelId])) continue;
    const wrapped = toItem(row, item, rows.labelSellers.has(item.bandId), names);
    if (wrapped.addedAt >= yearEnd) continue;
    (row.source === 'collection' ? buys : wishlist).push(wrapped);
  }
  return {
    ...clock,
    buys,
    wishlist,
    purchases: toPurchases(rows),
    rates: RATES,
    otherBuyers: rows.otherBuyers,
    crateMates: rows.crateMates.map(({ record, fan, matchIds, matchTimes }) => ({
      fan: {
        fanId: fan.fanId,
        name: fan.name.trim() || fan.username,
        username: fan.username,
        url: fanPageUrl(fan.username),
        imageId: fan.imageId,
      },
      lately: record.lately ?? null,
      matchIds,
      matchTimes,
    })),
    heard: rows.heard,
    crowd: rows.crowd,
    follows: rows.follows.map(({ kind, id, name, location, followedAt }) => ({
      kind,
      id,
      name,
      location,
      followedAt,
    })),
    followReleases: toFollowReleases(rows).filter((release) => release.releasedAt < yearEnd),
    ownTags: rows.ownTags,
  };
}
