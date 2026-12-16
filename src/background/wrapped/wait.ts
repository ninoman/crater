// The worker's side of the Wrapped page's wait (decisions §52): starts the first sync if nothing
// runs, and reports how far it is and how long is left.

import { fetchFanProfile } from '../../bandcamp';
import { db, getMe, type MeRecord } from '../../db';
import { loadSettings } from '../../shared/settings';
import type { WrappedWait } from '../../shared/wrappedWait';
import { fetchText } from '../http';
import { getSyncStatus, startSync } from '../meSync';
import { PACE_FLOOR_MS } from '../scanner/pace';
import { chromeScannerStore } from '../scanner/state';
import { isStalled, type Progress, storyReady, syncingWait, trackProgress } from './waitView';
import { markPurchasesTried, markWrappedWaiting, purchasesTried } from './waiting';
import { COLLECTION_BATCH_SIZE } from '../scanner/readLimits';

let sizeOf: { fanId: number; size: Promise<number | null> } | null = null;
let progress: Progress = { mark: '', at: 0 };

/**
 * Your collection's size from your profile page, once per worker: Bandcamp's order history has no
 * total, and the purchases are about as many as what you own.
 */
function collectionSize(me: MeRecord): Promise<number | null> {
  if (sizeOf?.fanId !== me.fanId) {
    const size = fetchFanProfile(fetchText, me.username).then(
      (profile) => profile.itemCount,
      () => null,
    );
    sizeOf = { fanId: me.fanId, size };
  }
  return sizeOf.size;
}

export async function getWrappedWait(): Promise<WrappedWait> {
  const now = Date.now();
  markWrappedWaiting(now);
  const me = await getMe(db);
  if (!me) return { state: 'signed-out' };
  if (storyReady(me, purchasesTried(me.fanId))) return { state: 'ready' };
  const status = await getSyncStatus();
  if (status.state !== 'known') return { state: 'signed-out' };
  const { activity } = status;
  if (activity.state === 'error') return { state: 'failed', cause: activity.cause };
  if (activity.state === 'idle' && me.syncedAt === null) void startSync('full');
  // Synced already, only the purchases are missing: the other lists needn't be read in full.
  else if (activity.state === 'idle') {
    const { fanId } = me;
    void startSync('incremental').finally(() => markPurchasesTried(fanId));
  }

  const syncing = activity.state === 'syncing' ? activity : null;
  const mark = `${syncing?.itemsFetched}:${syncing?.followingFetched}:${syncing?.purchasesFetched}:${syncing?.step}`;
  progress = trackProgress(progress, mark, now);
  const [settings, scanner, size] = await Promise.all([
    loadSettings(),
    chromeScannerStore.load(),
    collectionSize(me),
  ]);
  const { factor } = scanner.pace;
  return syncingWait({
    activity: syncing,
    owned: status.owned,
    collectionSize: size,
    collectionBatchSize: COLLECTION_BATCH_SIZE,
    paceMs: Math.max(PACE_FLOOR_MS, ((settings.paceMinMs + settings.paceMaxMs) / 2) * factor),
    throttled: factor > 1,
    // A back-off is a wait we know about, not a stall.
    stalled: !syncing?.retryAt && isStalled(progress, now),
    now,
  });
}
