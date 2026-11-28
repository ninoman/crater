// Reads a stack release's read buyers for the stack scorer (decisions §32), as plain data.

import { type ItemKey, keyToNumber } from '../../bandcamp';
import type { CraterDb } from '../schema';
import { getReleaseBuyers } from './alsoBought';
import { collectionFullyRead, collectionRead } from './fans';
import { getItemFields } from './items';

export interface StackBuyerData {
  fanId: number;
  /** Their distinct collection match ids, sorted, and the newest purchase time under each. */
  matchIds: Float64Array;
  times: Float64Array;
  size: number;
  read: 'full' | 'quick';
  /** When they bought this release, which a stack's quick read is anchored on. Null if unknown. */
  boughtAt: number | null;
}

/** The release's buyers other than you whose collection has been read. */
export async function getStackBuyers(
  db: CraterDb,
  releaseKey: ItemKey,
  meFanId: number | null,
): Promise<StackBuyerData[]> {
  const fanIds = await getReleaseBuyers(db, releaseKey, [], meFanId);
  const [[release], fans, lists] = await Promise.all([
    getItemFields(db, [releaseKey]),
    db.fans.bulkGet(fanIds),
    db.fanMatches.bulkGet(fanIds),
  ]);
  const matchId = keyToNumber(release?.albumKey ?? releaseKey);
  return fanIds.flatMap((fanId, i): StackBuyerData[] => {
    const fan = fans[i];
    const list = lists[i];
    if (!fan || !list || !collectionRead(fan.status)) return [];
    const at = list.matchIds.indexOf(matchId);
    const time = at < 0 ? 0 : (list.matchTimes[at] ?? 0);
    return [
      {
        fanId,
        matchIds: list.matchIds,
        times: list.matchTimes,
        size: Math.max(list.matchIds.length, fan.collectionSize ?? fan.scannedItems),
        read: collectionFullyRead(fan.status) ? 'full' : 'quick',
        boughtAt: time > 0 ? time : null,
      },
    ];
  });
}
