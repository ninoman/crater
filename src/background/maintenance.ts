// Once-a-day housekeeping: forget fans nobody has shown us in a long time, so the database
// stops growing with fans that no longer matter (decisions §9), and items nobody owns any more
// (§55). Then queue the top lately crate mates' re-reads that are due (§11), and the weekly
// reads of your follows (§23).

import { db } from '../db';
import { DAY_MS } from '../shared/time';
import type { ForgotOldData } from '../shared/storageUsage';
import { forgetOldData } from './forgetOldData';
import { keepAliveWhile } from './keepAlive';
import { refreshCrateMates } from './recommend';
import { queueFollowReleases, rescanLatelyCrateMates } from './scanner';
import { CATALOG_FORGET_MS, FAN_FORGET_MS } from './scanner/freshness';

export const MAINTENANCE_ALARM = 'maintenance';
const DAY_MINUTES = 24 * 60;
/** *Free up space* keeps a week of fans and catalogue reads instead of a month (decisions §68). */
export const FREE_UP_SPACE_FORGET_MS = 7 * DAY_MS;

export async function ensureMaintenanceAlarm(): Promise<void> {
  // Re-creating it on every wake-up would keep pushing the first run back.
  if (!(await chrome.alarms.get(MAINTENANCE_ALARM))) {
    await chrome.alarms.create(MAINTENANCE_ALARM, { periodInMinutes: DAY_MINUTES });
  }
}

export async function runMaintenance(): Promise<void> {
  // A heavy database takes minutes, mostly in the item sweep.
  await forget(FAN_FORGET_MS, CATALOG_FORGET_MS);
  await rescanLatelyCrateMates();
  await queueFollowReleases();
}

/** The popup's *Free up space*: the daily forget now, with a one-week cutoff (decisions §68). */
export function freeUpSpace(): Promise<ForgotOldData> {
  return forget(FREE_UP_SPACE_FORGET_MS, FREE_UP_SPACE_FORGET_MS);
}

async function forget(fanForgetMs: number, catalogForgetMs: number): Promise<ForgotOldData> {
  const forgot = await keepAliveWhile(
    forgetOldData(db, { now: Date.now(), fanForgetMs, catalogForgetMs }),
  );
  // Forgotten fans may have been crate mates, and the base rates behind every score moved.
  if (forgot.fans > 0) refreshCrateMates();
  return forgot;
}
