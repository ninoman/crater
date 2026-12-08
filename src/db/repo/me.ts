import type { Viewer } from '../../bandcamp';
import type { CraterDb, MeRecord } from '../schema';

export function getMe(db: CraterDb): Promise<MeRecord | undefined> {
  return db.me.get('self');
}

/** Records the logged-in fan. A different fan than before starts unsynced. */
export async function saveViewer(db: CraterDb, viewer: Viewer): Promise<MeRecord> {
  const current = await getMe(db);
  const me: MeRecord = {
    id: 'self',
    fanId: viewer.fanId,
    username: viewer.username,
    syncedAt: current?.fanId === viewer.fanId ? current.syncedAt : null,
    ...(current?.fanId === viewer.fanId && current.genresRead ? { genresRead: true } : {}),
    ...(current?.fanId === viewer.fanId && current.purchasesRead ? { purchasesRead: true } : {}),
  };
  await db.me.put(me);
  return me;
}

/** Records a finished sync; a full one also marks your items' genres read. */
export async function markSynced(db: CraterDb, at: number, full = false): Promise<void> {
  await db.me.update('self', full ? { syncedAt: at, genresRead: true } : { syncedAt: at });
}

/** Records that your Purchases were read to the end. */
export async function markPurchasesRead(db: CraterDb): Promise<void> {
  await db.me.update('self', { purchasesRead: true });
}
