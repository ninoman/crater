// Queues release-page reads for the Wrapped year's buys with no tags yet, for Wrapped's sub-genres
// (decisions §44). Within the D05 queue and its daily budget, like every other request.

import { type CraterDb, enqueueAt, unreadBuysSince } from '../../db';
import { wrappedYear } from '../../shared/wrappedEntry';
import { TAG_READS } from './priority';

/** Queues a page read per unread buy since Wrapped's year began, newest first. Returns how many. */
export async function queueTagReads(db: CraterDb, fanId: number, now: number): Promise<number> {
  const yearStart = new Date(wrappedYear(new Date(now)), 0, 1).getTime();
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
