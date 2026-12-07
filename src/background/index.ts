// Service worker entry. Owns the database, the scan queue and all Bandcamp requests.
// Listeners must be registered synchronously at top level so Chrome can wake the worker for them.

import { db } from '../db';
import { listenForMessages } from '../shared/messages';
import { opfsSnapshot } from './backupHandlers';
import { recoverInterruptedImport } from './importRecovery';
import { listenForNotificationClicks } from './follows/notify';
import { keepAliveWhile } from './keepAlive';
import { chromeImportStateStore } from './importState';
import { ensureMaintenanceAlarm, MAINTENANCE_ALARM, runMaintenance } from './maintenance';
import { onSynced, startSync } from './meSync';
import { kickOwnershipMigration } from './ownershipMigration';
import { refreshCrateMates } from './recommend';
import { handlers } from './router';
import {
  closeReleaseTab,
  ensureScannerAlarm,
  kickScanner,
  onStackRead,
  queueFollowReleases,
  SCANNER_ALARM,
  seedFromSync,
} from './scanner';
import { chromeScannerStore } from './scanner/state';
import { onStackJobDone } from './stacks';
import { forgetWrappedOutOfSeason, publishFirstSyncDone } from './wrapped/entry';

listenForMessages(handlers);
onStackRead((stackId, release) => {
  onStackJobDone(stackId, release).catch((error: unknown) =>
    console.warn('crater: could not re-score stacks', error),
  );
});
// A sync may bring new follows, whose releases are then read (decisions §23).
onSynced(async (result) => {
  await seedFromSync(result);
  await queueFollowReleases();
});
listenForNotificationClicks();
chrome.permissions.onAdded.addListener(listenForNotificationClicks);

// Opening may run a schema upgrade that takes minutes on a big database. Every other use of `db`
// waits for this same open.
keepAliveWhile(db.open()).catch((error: unknown) =>
  console.error('crater: the database failed to open', error),
);

chrome.runtime.onStartup.addListener(() => {
  void startSync('incremental');
});

// An update may change how crate mates are scored, so don't wait for the next sync to see it.
chrome.runtime.onInstalled.addListener(() => {
  refreshCrateMates();
});

chrome.tabs.onRemoved.addListener((tabId) => {
  closeReleaseTab(tabId).catch((error: unknown) =>
    console.warn('crater: could not drop a closed release', error),
  );
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SCANNER_ALARM) kickScanner();
  if (alarm.name === MAINTENANCE_ALARM) {
    runMaintenance().catch((error: unknown) => console.error('crater: maintenance failed', error));
    // Daily, so Wrapped's data goes when the season ends (decisions §44).
    void forgetWrappedOutOfSeason();
  }
});

// An import cut short by a killed worker is put right first. Until it is, the import flag it left
// behind keeps the scanner and every sync still, and the ownership migration (§27) waits too.
void recoverInterruptedImport(db, chromeImportStateStore, opfsSnapshot, async () => {
  await chromeScannerStore.save({ importing: false });
})
  .catch((error: unknown) => console.error('crater: import recovery failed', error))
  .finally(() => {
    kickScanner();
    void kickOwnershipMigration(db);
  });

// Every wake-up, including the one after the worker was killed, picks the queue back up.
void ensureScannerAlarm();
void ensureMaintenanceAlarm();
void forgetWrappedOutOfSeason();
void publishFirstSyncDone().catch((error: unknown) =>
  console.warn('crater: could not publish the first sync', error),
);
