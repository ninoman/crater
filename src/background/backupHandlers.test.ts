import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupSummary } from '../shared/backupFile';
import type { CraterDb } from '../db';

const calls: string[] = [];
let finishExport: () => void = () => {};

vi.mock('../db', () => ({
  exportDatabase: () =>
    new Promise((resolve) => {
      calls.push('export');
      finishExport = () => resolve({ file: new Blob(), summary: {} as BackupSummary });
    }),
  importDatabase: vi.fn(),
}));
vi.mock('../shared/backupStaging', () => ({
  stageFile: vi.fn(async () => {}),
  readStagedFile: vi.fn(),
  hasStagedFile: vi.fn(),
  discardStagedFile: vi.fn(),
}));
vi.mock('./scanner', () => ({
  resetScanDataAfterImport: vi.fn(),
  whileScannerPausedForBackup: async <T>(work: () => Promise<T>) => {
    calls.push('pause');
    try {
      return await work();
    } finally {
      calls.push('resume');
    }
  },
}));
vi.mock('./importState', () => ({
  chromeImportStateStore: { load: async () => ({ outcome: null }), save: vi.fn() },
}));
vi.mock('./keepAlive', () => ({ keepAliveWhile: <T>(work: Promise<T>) => work }));
vi.mock('./ownershipMigration', () => ({}));
vi.mock('./recommend', () => ({}));
vi.mock('./errorLog', () => ({}));

const { backupHandlers } = await import('./backupHandlers');
const SENDER = {} as chrome.runtime.MessageSender;
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  calls.length = 0;
});

describe('exportBackup', () => {
  it('runs with the scanner paused, and lifts the pause when done', async () => {
    const handlers = backupHandlers({} as CraterDb);
    const done = handlers.exportBackup({}, SENDER);
    await tick();
    expect(calls).toEqual(['pause', 'export']);
    finishExport();
    await done;
    expect(calls).toEqual(['pause', 'export', 'resume']);
  });

  it('refuses a second export or an import while one runs', async () => {
    const handlers = backupHandlers({} as CraterDb);
    const first = handlers.exportBackup({}, SENDER);
    await tick();
    await expect(handlers.exportBackup({}, SENDER)).rejects.toThrow('already being saved');
    await expect(handlers.importBackup({}, SENDER)).rejects.toThrow('already being saved');
    finishExport();
    await first;
    expect(calls.filter((call) => call === 'export')).toHaveLength(1);
  });
});
