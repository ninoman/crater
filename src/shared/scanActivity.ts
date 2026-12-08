// What the scanner is doing for the lists built from crate mates, from its status, so an empty
// list can show work in progress instead of a dead end.

import type { ScannerStatus } from './scan';
import type { SyncingActivity } from './sync';

export type ScanActivity =
  /** Your own collection is still syncing, so there's nothing to scan yet. */
  | { kind: 'syncing'; sync: SyncingActivity }
  | { kind: 'scanning'; releases: { scanned: number; total: number }; fansRead: number }
  /** Work is queued but nothing is sent: paused, out of budget or backing off. */
  | { kind: 'stopped'; releases: { scanned: number; total: number }; fansRead: number }
  /** Nothing queued, so an empty list will stay empty for now. */
  | { kind: 'idle' };

export function scanActivity(status: ScannerStatus): ScanActivity {
  if (status.queued.release + status.queued.fan === 0) return { kind: 'idle' };
  const progress = { releases: status.ownReleases, fansRead: status.fansScanned };
  return status.pause ? { kind: 'stopped', ...progress } : { kind: 'scanning', ...progress };
}
