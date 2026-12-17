// The forgetting half of the daily maintenance (decisions §9, §55), shared with the popup's
// *Free up space*, which runs it now with a shorter cutoff (§68).

import {
  type CraterDb,
  crateMateFanIds,
  forgetCatalogsReadBefore,
  forgetFansNotSeenSince,
  forgetOrphanedItems,
  getMe,
  queuedTargets,
} from '../db';
import type { ForgotOldData } from '../shared/storageUsage';

/**
 * Forgets fans not seen within `fanForgetMs` and catalogue reads older than `catalogForgetMs`,
 * then items nobody owns or points at any more. You, your crate mates and fans waiting for a
 * scan always stay.
 */
export async function forgetOldData(
  db: CraterDb,
  {
    now,
    fanForgetMs,
    catalogForgetMs,
  }: { now: number; fanForgetMs: number; catalogForgetMs: number },
): Promise<ForgotOldData> {
  const [me, crateMates, waiting] = await Promise.all([
    getMe(db),
    crateMateFanIds(db),
    queuedTargets(db, 'fan'),
  ]);
  // You and your crate mates feed every recommendation, however long ago a page showed them.
  // Fans waiting for a scan hold almost nothing yet, and a long seed backlog outlasts the cutoff.
  const keep = new Set([...crateMates, ...[...waiting].map(Number)]);
  if (me) keep.add(me.fanId);
  const fans = await forgetFansNotSeenSince(db, now - fanForgetMs, keep);
  await forgetCatalogsReadBefore(db, now - catalogForgetMs);
  // Runs even when no fan went, to clear what earlier forgets left.
  const items = await forgetOrphanedItems(db);
  return { fans, items };
}
