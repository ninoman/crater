// What a full-database backup file must look like, and the pure helpers around it.
// The file itself is dexie-export-import's format (decisions §10); only its header is checked here.

import { z } from 'zod';
import { plural } from './text';

/** The header `peakImportFile` reads from the top of the file, before any row is parsed. */
export const backupMetaSchema = z.object({
  formatName: z.literal('dexie'),
  formatVersion: z.literal(1),
  data: z.object({
    databaseName: z.string(),
    databaseVersion: z.number().int().positive(),
    tables: z.array(
      z.object({ name: z.string(), schema: z.string(), rowCount: z.number().int().nonnegative() }),
    ),
  }),
});

export type BackupMeta = z.infer<typeof backupMetaSchema>;

export interface BackupSummary {
  tables: number;
  rows: number;
}

export function backupFilename(date: Date): string {
  return `crater-backup-${date.toISOString().slice(0, 10)}.json.gz`;
}

/** Whether a file starts with gzip's magic bytes, `1f 8b`. */
export function isGzip(head: Uint8Array): boolean {
  return head[0] === 0x1f && head[1] === 0x8b;
}

export function summarizeBackup(meta: BackupMeta): BackupSummary {
  const { tables } = meta.data;
  return { tables: tables.length, rows: tables.reduce((sum, table) => sum + table.rowCount, 0) };
}

export function backupSummaryText({ tables, rows }: BackupSummary): string {
  return `Restored ${plural(rows, 'row')} in ${plural(tables, 'table')}`;
}

/** Reads a file header. Throws a message fit for the user when it isn't a Crater backup. */
export function parseBackupMeta(json: unknown): BackupMeta {
  const parsed = backupMetaSchema.safeParse(json);
  if (!parsed.success) throw new Error("That file isn't a Crater backup.");
  return parsed.data;
}

/**
 * The oldest schema whose backups can still be imported (decisions §56): from v21 on, rows are
 * stored as now, so none need migrating.
 */
export const OLDEST_RESTORABLE_VERSION = 21;

/** Throws unless a backup's schema version is one this build can restore. */
export function assertRestorableVersion(fileVersion: number, buildVersion: number): void {
  if (fileVersion > buildVersion) {
    throw new Error(
      'That backup was made by a newer version of Crater. Update the extension, then import it again.',
    );
  }
  if (fileVersion < OLDEST_RESTORABLE_VERSION) {
    throw new Error(
      'That backup was made by a Crater version from before November 2026, which this version can’t import. Nothing was changed.',
    );
  }
}

/** How far an import got, kept durably so a worker that dies mid-import can be put right. */
export type ImportPhase = 'snapshotting' | 'writing' | 'cleanup';

/** The latest import as the worker runs it, so a reopened popup can follow it (decisions §10). */
export type ImportRun =
  | { state: 'running'; phase: ImportPhase | null }
  | { state: 'done'; summary: BackupSummary }
  | { state: 'failed'; error: string };

/** Where the worker keeps the import's state (background/importState.ts). */
export const IMPORT_STATE_KEY = 'import';

/**
 * A running import from that stored state. The popup reads it straight from storage when it
 * opens, since a worker busy importing can take seconds to answer a message.
 */
export function runningImport(stored: unknown): ImportRun | null {
  const state = stored as
    | { phase?: ImportPhase | null; outcome?: { state: string } | null }
    | undefined;
  return state?.outcome?.state === 'running'
    ? { state: 'running', phase: state.phase ?? null }
    : null;
}

/** What startup recovery found after an interrupted import. */
export type ImportNotice =
  | 'rolled-back'
  | 'completed'
  | 'cancelled'
  | 'restore-failed'
  | 'snapshot-left';

export function importNoticeText(notice: ImportNotice): string {
  switch (notice) {
    case 'rolled-back':
      return 'An interrupted import was rolled back. Your previous data is back.';
    case 'completed':
      return 'An interrupted import had finished writing, so it was kept.';
    case 'cancelled':
      return 'An interrupted import was cancelled before it changed anything.';
    case 'restore-failed':
      return 'An interrupted import couldn’t be rolled back automatically. Your data may be incomplete; a safety copy was kept.';
    case 'snapshot-left':
      return 'A safety copy from an earlier import is still stored and wasn’t restored.';
  }
}
