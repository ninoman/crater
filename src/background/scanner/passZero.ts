// Pass 0 (decisions §12): once a release's supporter list is in, order their scans by what we
// already know they own of yours. Free: no requests.

import type { ItemKey } from '../../bandcamp';
import { followedFanIds, gatherPassZero, getMe, rankFanJobs, type CraterDb } from '../../db';
import { followedFirst } from '../../scoring/following';
import { passZeroOrder } from '../../scoring/supporterRank';
import { supporters, weight } from '../../scoring/weights';

/**
 * The release's supporters, fans you follow first (decisions §16), then best expected overlap.
 * Empty when the release or its list isn't stored.
 */
export async function supporterOrder(db: CraterDb, releaseKey: ItemKey): Promise<number[]> {
  const me = await getMe(db);
  const basis = await gatherPassZero(db, releaseKey, me?.fanId ?? null);
  if (!basis) return [];
  const weights = new Map(
    [...basis.counts].map(([id, count]) => [id, weight(supporters([count.bandcamp], count.known))]),
  );
  return followedFirst(passZeroOrder({ ...basis, weights }), await followedFanIds(db));
}

/** Ranks the release's queued, not-yet-started fan jobs in `supporterOrder`. */
export async function rankSupporters(db: CraterDb, releaseKey: ItemKey): Promise<void> {
  const order = await supporterOrder(db, releaseKey);
  // Ranks start at 1: a release job (rank 0) in the same place in line goes first.
  await rankFanJobs(db, new Map(order.map((fanId, i) => [fanId, i + 1])));
}
