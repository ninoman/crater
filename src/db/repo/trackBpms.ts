import type { ItemKey } from '../../bandcamp';
import type { Bpm } from '../../shared/bpm';
import type { CraterDb } from '../schema';

/** Raise it when detection gets better, so every track is detected again when it's next played. */
const BPM_METHOD = 2;

/** Null when the track was never analysed, or only in an older way. */
export async function trackBpm(db: CraterDb, trackKey: ItemKey): Promise<{ bpm: Bpm } | null> {
  const row = await db.trackBpms.get(trackKey);
  return row?.method === BPM_METHOD ? { bpm: row.bpm } : null;
}

export async function saveTrackBpm(db: CraterDb, trackKey: ItemKey, bpm: Bpm): Promise<void> {
  await db.trackBpms.put({ trackKey, bpm, method: BPM_METHOD });
}
