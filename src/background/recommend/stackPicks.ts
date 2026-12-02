// A stack's picks (decisions §36): each release scored as Also bought scores it, its read buyers
// gathered, then combined by the pure scorer and dressed as rows.

import { artUrl, type ItemKey, keyFromNumber, keyToNumber } from '../../bandcamp';
import {
  type CraterDb,
  getDisplayItems,
  getStackBuyers,
  type ItemRecord,
  type StackBuyerData,
  type StackRecord,
  stackContents,
} from '../../db';
import { MONTH_MS } from '../../scoring/lately';
import {
  commonGround,
  lately,
  readReachesYear,
  STACK_RELEASE_LIMIT,
  type StackBuyer,
  type StackPick,
  type StackRelease,
  thinReleases,
} from '../../scoring/stackPicks';
import type { StackReadStatus, StackRelease as StackReadRelease } from '../../shared/scan';
import type { StackPickRow, StackPicksResult, StackReleaseView } from '../../shared/stacks';
import { scoreAlsoBought } from './alsoBought';
import { loadFollowedReleases } from './followSignal';
import { loadHideScopes } from './hideScopes';

/** Picks a stack shows. */
export const STACK_PICKS_LIMIT = 30;
/** Past this many releases a tag stack scores only releases already read, so opening it stays cheap. */
export const LARGE_TAG_STACK = 25;

export interface StackPicksContext {
  db: CraterDb;
  meFanId: number | null;
  followingBoost: boolean;
  ignoreCompilations: boolean;
  latelyHalfLifeMonths: number;
  inCart: ReadonlySet<ItemKey>;
  now: number;
  readStatus: (stackId: number, releases: StackReadRelease[]) => Promise<StackReadStatus>;
}

/** The stack's releases as the scanner takes them, with their records. Null if its tag is gone. */
export async function stackReleases(
  db: CraterDb,
  row: StackRecord,
): Promise<{
  name: string;
  /** All its releases, the ones without a stored record included. */
  total: number;
  items: Map<ItemKey, ItemRecord>;
  releases: StackReadRelease[];
} | null> {
  const contents = await stackContents(db, row);
  if (!contents) return null;
  const items = await getDisplayItems(db, contents.items);
  const releases = contents.items.flatMap((itemKey) => {
    const item = items.get(itemKey);
    return item ? [{ itemKey, url: item.url }] : [];
  });
  return { name: contents.name, total: contents.items.length, items, releases };
}

/** The scorer's view of a buyer: Lately counts only reads reaching the last year. */
export function toStackBuyer(buyer: StackBuyerData, now: number): StackBuyer {
  const { fanId, matchIds, times, size } = buyer;
  // A stack's quick read is anchored on their purchase of the stack release (§12).
  const readsYear = readReachesYear(buyer.read, buyer.boughtAt, now);
  return { fanId, matchIds, times, size, readsYear };
}

/** `hideHeard` leaves out releases you've heard, before the picks are cut to length (decisions §22). */
export async function computeStackPicks(
  ctx: StackPicksContext,
  row: StackRecord,
  hideHeard = false,
): Promise<StackPicksResult | null> {
  const { db } = ctx;
  const found = await stackReleases(db, row);
  if (!found) return null;
  const { name, items, releases } = found;
  const status = await ctx.readStatus(row.id, releases);
  const skip = (key: ItemKey) =>
    row.kind === 'tag' && releases.length > LARGE_TAG_STACK && status.releases[key] !== 'ready';

  // The same for every release, and slow with many follows: loaded once for the stack.
  const followed = await loadFollowedReleases(db, ctx.followingBoost);
  const scored = await Promise.all(
    releases
      .filter(({ itemKey }) => !skip(itemKey))
      .map(async ({ itemKey }) => {
        const [release, buyers] = await Promise.all([
          scoreAlsoBought(db, itemKey, ctx.meFanId, STACK_RELEASE_LIMIT, {
            followingBoost: ctx.followingBoost,
            ignoreCompilations: ctx.ignoreCompilations,
            inCart: ctx.inCart,
            followed,
          }),
          getStackBuyers(db, itemKey, ctx.meFanId),
        ]);
        const stack: StackRelease = {
          id: keyToNumber(release.data.matchKey),
          scored: release.scored,
          buyers: buyers.map((buyer) => toStackBuyer(buyer, ctx.now)),
        };
        return { itemKey, release, stack };
      }),
  );

  const stack = scored.map((s) => s.stack);
  const heard = scored[0]?.release.data.heard ?? new Set<ItemKey>();
  const leftOut = {
    excluded: new Set([
      ...scored.flatMap((s) => [...s.release.excluded.ids]),
      ...(hideHeard ? [...heard].map(keyToNumber) : []),
    ]),
    muted: new Set(row.muted.map(keyToNumber)),
  };
  const recent =
    row.mode === 'lately'
      ? lately(stack, leftOut, ctx.now, ctx.latelyHalfLifeMonths * MONTH_MS, STACK_PICKS_LIMIT)
      : null;
  const result = recent ?? commonGround(stack, leftOut, STACK_PICKS_LIMIT);

  const counted = stack.filter((r) => r.buyers.length > 0).map((r) => r.id);
  const buyerless = new Set(stack.filter((r) => r.buyers.length === 0).map((r) => r.id));
  const thin = new Set(thinReleases(result, counted));
  const idOf = new Map(scored.map((s) => [s.itemKey, s.stack.id]));
  const coverOf = new Map(scored.map((s) => [s.stack.id, cover(items.get(s.itemKey))]));
  const views = releases.map(({ itemKey, url }): StackReleaseView => {
    const item = items.get(itemKey);
    const id = idOf.get(itemKey);
    return {
      itemKey,
      title: item?.title ?? '',
      artist: item?.artist ?? '',
      url,
      coverUrl: cover(item),
      read: status.releases[itemKey] ?? 'unread',
      thin: id !== undefined && thin.has(id),
      skipped: id === undefined,
      noBuyers: id !== undefined && buyerless.has(id) && status.releases[itemKey] === 'ready',
    };
  });

  return {
    stackId: row.id,
    name,
    kind: row.kind,
    mode: row.mode,
    releases: views,
    counted: result.releases,
    rows: await toRows(db, result.picks, { followed, heard, coverOf }),
    lately: recent && { countingBuyers: recent.countingBuyers, totalBuyers: recent.totalBuyers },
    status,
    // Only worth a second pass when there's nothing to show.
    everythingFiltered:
      result.picks.length === 0 &&
      (recent
        ? lately(stack, NOTHING_LEFT_OUT, ctx.now, ctx.latelyHalfLifeMonths * MONTH_MS, 1)
        : commonGround(stack, NOTHING_LEFT_OUT, 1)
      ).picks.length > 0,
  };
}

const NOTHING_LEFT_OUT = { excluded: new Set<number>(), muted: new Set<number>() };

function cover(item: ItemRecord | undefined): string | null {
  return item?.artId == null ? null : artUrl(item.artId);
}

async function toRows(
  db: CraterDb,
  picks: readonly StackPick[],
  facts: {
    followed: ReadonlyMap<number, string>;
    heard: ReadonlySet<ItemKey>;
    coverOf: ReadonlyMap<number, string | null>;
  },
): Promise<StackPickRow[]> {
  const items = await getDisplayItems(
    db,
    picks.map((pick) => keyFromNumber(pick.id)),
  );
  const scopes = await loadHideScopes(db, items);
  return picks.flatMap((pick): StackPickRow[] => {
    const matchKey = keyFromNumber(pick.id);
    const item = items.get(matchKey);
    const hide = scopes.get(matchKey);
    if (!item || !hide) return [];
    return [
      {
        matchKey,
        title: item.title,
        artist: item.artist,
        label: item.label,
        url: item.url,
        coverUrl: cover(item),
        followed: facts.followed.get(pick.id) ?? null,
        heard: facts.heard.has(matchKey),
        hide,
        agreeing: pick.agreeing,
        viaCovers: pick.via.map((id) => facts.coverOf.get(id) ?? null),
        buyers: pick.buyers,
      },
    ];
  });
}
