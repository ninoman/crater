import { useCallback, useEffect, useState } from 'react';
import {
  backupFilename,
  backupSummaryText,
  type ImportPhase,
  type ImportRun,
} from '../shared/backupFile';
import { discardStagedFile, readStagedFile, stageFile } from '../shared/backupStaging';
import { sendMessage } from '../shared/messages';
import { saveFile } from './saveFile';

export type DatabaseBackupStatus =
  | { state: 'idle' }
  | { state: 'working'; action: 'export' | 'staging' }
  | { state: 'importing'; phase: ImportPhase | null }
  | { state: 'exported' }
  | { state: 'imported'; summary: string }
  | { state: 'error'; error: string };

const POLL_MS = 1000;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function fromRun(run: ImportRun): DatabaseBackupStatus {
  switch (run.state) {
    case 'running':
      return { state: 'importing', phase: run.phase };
    case 'done':
      return { state: 'imported', summary: backupSummaryText(run.summary) };
    case 'failed':
      return { state: 'error', error: run.error };
  }
}

/**
 * Export and import of the whole database as one file. The import runs in the worker, so this
 * follows it by polling, including one started before the popup was last closed.
 */
export function useDatabaseBackup() {
  const [status, setStatus] = useState<DatabaseBackupStatus>({ state: 'idle' });
  const [following, setFollowing] = useState(true);

  useEffect(() => {
    if (!following) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const poll = () => {
      sendMessage('getImportRun', {}).then(
        (run) => {
          if (cancelled) return;
          if (run) setStatus(fromRun(run));
          if (run?.state === 'running') timer = setTimeout(poll, POLL_MS);
          else setFollowing(false);
        },
        () => !cancelled && setFollowing(false),
      );
    };
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [following]);

  const exportBackup = useCallback(async () => {
    setStatus({ state: 'working', action: 'export' });
    try {
      await sendMessage('exportBackup', {});
      saveFile(backupFilename(new Date()), await readStagedFile('export'));
      setStatus({ state: 'exported' });
    } catch (error) {
      setStatus({ state: 'error', error: errorText(error) });
    }
    // A revoked blob URL may still be mid-save, but the OPFS entry only unlinks on last close.
    await discardStagedFile('export');
  }, []);

  const importBackup = useCallback(async (file: File) => {
    setStatus({ state: 'working', action: 'staging' });
    try {
      await stageFile('import', file);
      await sendMessage('importBackup', {});
      setStatus({ state: 'importing', phase: null });
      setFollowing(true);
    } catch (error) {
      setStatus({ state: 'error', error: errorText(error) });
    }
  }, []);

  return { status, exportBackup, importBackup };
}
