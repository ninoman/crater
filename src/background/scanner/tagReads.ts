// Queues release-page reads for this year's buys with no tags yet, for Wrapped's sub-genres
// (decisions §44). Within the D05 queue and its daily budget, like every other request.

import { type CraterDb, enqueueAt, unreadBuysSince } from '../../db';
import { TAG_READS } from './priority';

/** Queues a page read per unread buy of the current year, newest first. Returns how many. */
export async function queueTagReads(db: CraterDb, fanId: number, now: number): Promise<number> {
  const yearStart = new Date(new Date(now).getFullYear(), 0, 1).getTime();
  const reads = await unreadBuysSince(db, fanId, yearStart);
  await enqueueAt(
    db,
    reads.map((read) => ({
      spec: { kind: 'release' as const, target: read.itemKey, url: read.url },
      at: -read.addedAt,
    })),
    TAG_READS,
  );
  return reads.length;
}
