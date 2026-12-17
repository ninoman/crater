// Once-a-day housekeeping: forget fans nobody has shown us in a long time, so the database
// stops growing with fans that no longer matter (decisions §9), and items nobody owns any more
// (§55). Then queue the top lately crate mates' re-reads that are due (§11), and the weekly
// reads of your follows (§23).

import { db } from '../db';
import { DAY_MS } from '../shared/time';
import { type ForgotOldData, KEEP_DAYS_CHOICES, type KeepDays } from '../shared/storageUsage';
import { forgetOldData } from './forgetOldData';
import { keepAliveWhile } from './keepAlive';
import { refreshCrateMates } from './recommend';
import { queueFollowReleases, rescanLatelyCrateMates } from './scanner';
import { CATALOG_FORGET_MS, FAN_FORGET_MS } from './scanner/freshness';

export const MAINTENANCE_ALARM = 'maintenance';
const DAY_MINUTES = 24 * 60;

export async function ensureMaintenanceAlarm(): Promise<void> {
  // Re-creating it on every wake-up would keep pushing the first run back.
  if (!(await chrome.alarms.get(MAINTENANCE_ALARM))) {
    await chrome.alarms.create(MAINTENANCE_ALARM, { periodInMinutes: DAY_MINUTES });
  }
}

export async function runMaintenance(): Promise<void> {
  // A heavy database takes minutes, mostly in the item sweep.
  // The sweep failing must not skip the scan queueing below.
  try {
    await forget(FAN_FORGET_MS, CATALOG_FORGET_MS);
  } finally {
    await rescanLatelyCrateMates();
    await queueFollowReleases();
  }
}

/** The popup's *Free up space*: the daily forget now, keeping the days you picked (decisions §68). */
export async function freeUpSpace(keepDays: KeepDays): Promise<ForgotOldData> {
  // The popup's choice arrives as a message; anything else must not become a cutoff of zero.
  if (!KEEP_DAYS_CHOICES.includes(keepDays)) throw new Error(`Unknown cutoff: ${keepDays} days`);
  return forget(keepDays * DAY_MS, keepDays * DAY_MS);
}

async function forget(fanForgetMs: number, catalogForgetMs: number): Promise<ForgotOldData> {
  const forgot = await keepAliveWhile(
    forgetOldData(db, { now: Date.now(), fanForgetMs, catalogForgetMs }),
  );
  // Forgotten fans may have been crate mates, and the base rates behind every score moved.
  if (forgot.fans > 0) refreshCrateMates();
  return forgot;
}
