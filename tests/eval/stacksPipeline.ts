// The Stacks go/no-go (ROADMAP "Stacks" step 1, decisions §36): tags as ground truth. For each tag
// on 4 or more of your releases, hold one out, stack the rest, and see whether the held-out release
// is in the top 30 of the stack's picks, of the best single release's Also bought, and of For you.
// Everything it returns is aggregate numbers.

import { LATELY_HALF_LIFE_MONTHS } from '../../src/background/recommend/crateMateLimits';
import { type ItemKey, keyFromNumber, keyToNumber } from '../../src/bandcamp';
import { scoreAlsoBought } from '../../src/background/recommend/alsoBought';
import { toStackBuyer } from '../../src/background/recommend/stackPicks';
import { type CraterDb, fanRows, getStackBuyers } from '../../src/db';
import { MONTH_MS } from '../../src/scoring/lately';
import {
  commonGround,
  lately,
  STACK_RELEASE_LIMIT,
  type StackRelease,
} from '../../src/scoring/stackPicks';
import { buildMethods, FOR_YOU_CRATE_MATES } from './methods';
import { candidatesByK, dropFanMatches, SEED, withHoldout } from './pipeline';
import { seededRandom } from './splits';

export const MIN_TAG_RELEASES = 4;
/** Purchases closer than this belong to one buying session. */
export const SESSION_GAP_MS = 3 * 24 * 60 * 60 * 1000;
/** A bigger session (a sale-day haul, an import) is too mixed to stand in for a stack. */
export const MAX_SESSION_RELEASES = 25;

/** Where the groups that stand in for stacks come from. */
export type GroupSource = 'tags' | 'purchase-sessions';
export const AT = 30;
/** Fold fans count down from here, apart from the deep-cuts eval's. */
const HOLDOUT_FAN_ID = -2_000_000_000;

export type StackMethod = 'commonGround' | 'lately' | 'bestSingle' | 'meanSingle' | 'forYou';

export interface StacksEval {
  /** Groups with at least MIN_TAG_RELEASES releases: one held-out release each. */
  groups: number;
  /** Mean recall@AT of the held-out release, per method. */
  recall: Record<StackMethod, number>;
  /** Mean stack size M (releases with read buyers) after the hold-out. */
  meanReleases: number;
}

export async function runStacksEval(
  db: CraterDb,
  log: (message: string) => void = () => undefined,
  source: GroupSource = 'tags',
): Promise<StacksEval> {
  const me = await db.me.get('self');
  if (!me) throw new Error('The backup has no signed-in fan (the "me" table is empty).');
  const mine = await fanRows(db, me.fanId);
  const tags = source === 'tags' ? await taggedReleases(db, mine) : purchaseSessions(mine);
  if (tags.length === 0) {
    throw new Error(
      source === 'tags'
        ? `No tag is on ${MIN_TAG_RELEASES} or more of your releases.`
        : `No buying session has ${MIN_TAG_RELEASES} or more releases.`,
    );
  }
  // You must not count as a buyer of your own releases, or your collection would leak the answer.
  await dropFanMatches(db, me.fanId);

  const scoredCache = new Map<number, StackRelease>();
  const releaseOf = async (id: number): Promise<StackRelease> => {
    const cached = scoredCache.get(id);
    if (cached) return cached;
    const release = await scoreRelease(db, keyFromNumber(id));
    scoredCache.set(id, release);
    return release;
  };

  const owned = new Set(mine.map((row) => keyToNumber(row.matchKey)));
  const forYou = buildMethods().find((m) => m.kind === 'forYou');
  if (!forYou) throw new Error('For you is missing from the eval methods.');
  const next = seededRandom(SEED);
  const sums: Record<StackMethod, number> = {
    commonGround: 0,
    lately: 0,
    bestSingle: 0,
    meanSingle: 0,
    forYou: 0,
  };
  let releasesSum = 0;
  let fanId = HOLDOUT_FAN_ID;

  for (const [i, ids] of tags.entries()) {
    log(`Group ${i + 1}/${tags.length} (${ids.length} releases)`);
    const heldOut = ids[Math.floor(next() * ids.length)] as number;
    const stack = await Promise.all(ids.filter((id) => id !== heldOut).map(releaseOf));
    const excluded = new Set([...owned].filter((id) => id !== heldOut));
    const leftOut = { excluded, muted: new Set<number>() };
    const hit = (list: readonly { id: number }[]): number =>
      list.some((p) => p.id === heldOut) ? 1 : 0;

    const ground = commonGround(stack, leftOut, AT);
    sums.commonGround += hit(ground.picks);
    releasesSum += ground.releases;
    const halfLife = LATELY_HALF_LIFE_MONTHS * MONTH_MS;
    sums.lately += hit(lately(stack, leftOut, Date.now(), halfLife, AT).picks);

    const singles = stack.map((r) => hit(r.scored.filter((s) => !excluded.has(s.id)).slice(0, AT)));
    sums.bestSingle += Math.max(0, ...singles);
    sums.meanSingle += singles.length ? singles.reduce((a, b) => a + b, 0) / singles.length : 0;

    fanId -= 1;
    const fold = fanId;
    const kept = mine.filter((row) => keyToNumber(row.matchKey) !== heldOut);
    sums.forYou += await withHoldout(db, fold, kept, new Set([heldOut]), async () => {
      const byK = await candidatesByK(db, fold, [FOR_YOU_CRATE_MATES]);
      return hit(forYou.rank(byK.get(FOR_YOU_CRATE_MATES) ?? [], AT));
    });
  }

  const recall = Object.fromEntries(
    Object.entries(sums).map(([method, sum]) => [method, sum / tags.length]),
  ) as Record<StackMethod, number>;
  return { groups: tags.length, recall, meanReleases: releasesSum / tags.length };
}

/** Each tag's releases as distinct match ids among your own lists, for tags on enough of them. */
async function taggedReleases(
  db: CraterDb,
  mine: readonly { itemKey: ItemKey; matchKey: ItemKey }[],
): Promise<number[][]> {
  const matchOf = new Map(mine.map((row) => [row.itemKey, keyToNumber(row.matchKey)]));
  const byTag = new Map<number, Set<number>>();
  for (const row of await db.itemTags.toArray()) {
    const id = matchOf.get(row.itemKey);
    if (id === undefined) continue;
    for (const tagId of row.tagIds) byTag.set(tagId, (byTag.get(tagId) ?? new Set()).add(id));
  }
  return [...byTag.values()]
    .filter((ids) => ids.size >= MIN_TAG_RELEASES)
    .map((ids) => [...ids].sort((a, b) => a - b));
}

/**
 * Your collection split into buying sessions: purchases less than SESSION_GAP_MS apart, as
 * distinct match ids. Sessions of MIN_TAG_RELEASES to MAX_SESSION_RELEASES releases count;
 * undated purchases are left out.
 */
export function purchaseSessions(
  mine: readonly { matchKey: ItemKey; source: string; addedAt: number | null }[],
): number[][] {
  const dated = mine
    .filter((row) => row.source === 'collection' && row.addedAt !== null)
    .sort((a, b) => (a.addedAt as number) - (b.addedAt as number));
  const sessions: Set<number>[] = [];
  let last = Number.NEGATIVE_INFINITY;
  for (const row of dated) {
    const at = row.addedAt as number;
    if (at - last > SESSION_GAP_MS || sessions.length === 0) sessions.push(new Set());
    sessions.at(-1)?.add(keyToNumber(row.matchKey));
    last = at;
  }
  return sessions
    .filter((ids) => ids.size >= MIN_TAG_RELEASES && ids.size <= MAX_SESSION_RELEASES)
    .map((ids) => [...ids].sort((a, b) => a - b));
}

/** One release scored as Also bought scores it, keeping STACK_RELEASE_LIMIT, with its read buyers. */
async function scoreRelease(db: CraterDb, releaseKey: ItemKey): Promise<StackRelease> {
  // No follow boost: following isn't held out, so it could point at the answer.
  const { scored } = await scoreAlsoBought(db, releaseKey, null, STACK_RELEASE_LIMIT, {
    followingBoost: false,
  });
  const now = Date.now();
  const buyers = (await getStackBuyers(db, releaseKey, null)).map((b) => toStackBuyer(b, now));
  return { id: keyToNumber(releaseKey), scored, buyers };
}
