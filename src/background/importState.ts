// How far a database import got, kept in chrome.storage.local so a worker that dies mid-import
// can be put right on its next start (importRecovery.ts).

import {
  type BackupSummary,
  IMPORT_STATE_KEY,
  type ImportNotice,
  type ImportPhase,
} from '../shared/backupFile';

/** Kept apart from `phase`, which recovery needs; the popup reads both as an `ImportRun`. */
export type ImportOutcome =
  | { state: 'running' }
  | { state: 'done'; summary: BackupSummary }
  | { state: 'failed'; error: string };

export interface ImportState {
  phase: ImportPhase | null;
  /** What recovery found, shown in the popup until dismissed. */
  notice: ImportNotice | null;
  /** The latest import started from the popup, until the popup has seen how it ended. */
  outcome: ImportOutcome | null;
}

export interface ImportStateStore {
  load(): Promise<ImportState>;
  /** Merges `patch` into the stored state. */
  save(patch: Partial<ImportState>): Promise<void>;
}

const STORAGE_KEY = IMPORT_STATE_KEY;

// Saves overlap (a phase change while the popup dismisses a notice); chained, none drops another's
// field. A lost phase would make recovery discard the snapshot it should restore.
let lastSave: Promise<void> = Promise.resolve();

export const chromeImportStateStore: ImportStateStore = {
  async load() {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    return {
      phase: null,
      notice: null,
      outcome: null,
      ...(stored[STORAGE_KEY] as Partial<ImportState> | undefined),
    };
  },
  save(patch) {
    const run = async () => {
      await chrome.storage.local.set({ [STORAGE_KEY]: { ...(await this.load()), ...patch } });
    };
    const saved = lastSave.then(run, run);
    lastSave = saved.catch(() => {});
    return saved;
  },
};
