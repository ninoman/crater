// Message handlers for full-database backup. The file travels through staging (shared/backupStaging).

import { exportDatabase, importDatabase, type CraterDb, type SnapshotStore } from '../db';
import {
  discardStagedFile,
  hasStagedFile,
  readStagedFile,
  stageFile,
} from '../shared/backupStaging';
import type { MessageHandlers } from '../shared/messages';
import { logStepError } from './errorLog';
import { chromeImportStateStore } from './importState';
import { keepAliveWhile } from './keepAlive';
import { startSync } from './meSync';
import { refreshCrateMates } from './recommend';
import { resetScanDataAfterImport, whileScannerPausedForBackup } from './scanner';

export type BackupHandlers = Pick<
  MessageHandlers,
  'exportBackup' | 'importBackup' | 'getImportRun' | 'getImportNotice' | 'dismissImportNotice'
>;

export const opfsSnapshot: SnapshotStore = {
  save: (file) => stageFile('snapshot', file),
  load: () => readStagedFile('snapshot'),
  exists: () => hasStagedFile('snapshot'),
  discard: () => discardStagedFile('snapshot'),
};

async function importStaged(db: CraterDb) {
  try {
    // Kept alive throughout, waits included: no popup message holds the worker any more.
    const summary = await keepAliveWhile(
      whileScannerPausedForBackup(async () => {
        const summary = await importDatabase(
          db,
          await readStagedFile('import'),
          opfsSnapshot,
          (phase) => chromeImportStateStore.save({ phase, notice: null }),
        );
        await resetScanDataAfterImport();
        return summary;
      }),
    );
    // The backup's sync state comes from another browser and may predate your purchases.
    void startSync('incremental');
    return summary;
  } finally {
    await discardStagedFile('import');
    refreshCrateMates();
  }
}

const BUSY = 'A backup is already being saved or restored.';

export function backupHandlers(db: CraterDb): BackupHandlers {
  // In memory: a restarted worker has no export running.
  let exporting = false;
  const importRunning = async () =>
    (await chromeImportStateStore.load()).outcome?.state === 'running';

  return {
    exportBackup: async () => {
      // One at a time: a second export would double the load and lift the pause early.
      if (exporting || (await importRunning())) throw new Error(BUSY);
      exporting = true;
      try {
        const { file, summary } = await keepAliveWhile(
          whileScannerPausedForBackup(() => exportDatabase(db)),
        );
        await stageFile('export', file);
        return summary;
      } finally {
        exporting = false;
      }
    },
    importBackup: async () => {
      if (exporting || (await importRunning())) throw new Error(BUSY);
      await chromeImportStateStore.save({ outcome: { state: 'running' } });
      // Not awaited: the popup may close long before this ends, and its message with it.
      void importStaged(db).then(
        (summary) => chromeImportStateStore.save({ outcome: { state: 'done', summary } }),
        async (error: unknown) => {
          await logStepError('import', error);
          await chromeImportStateStore.save({
            outcome: {
              state: 'failed',
              error: error instanceof Error ? error.message : String(error),
            },
          });
        },
      );
      return null;
    },
    getImportRun: async () => {
      const { phase, outcome } = await chromeImportStateStore.load();
      if (!outcome) return null;
      if (outcome.state === 'running') return { state: 'running', phase };
      await chromeImportStateStore.save({ outcome: null });
      return outcome;
    },
    getImportNotice: async () => (await chromeImportStateStore.load()).notice,
    dismissImportNotice: async () => {
      await chromeImportStateStore.save({ notice: null });
      return null;
    },
  };
}
