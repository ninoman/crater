import 'fake-indexeddb/auto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CraterDb, exportDatabase, importDatabase, readBackup } from '../../src/db';
import { memorySnapshot } from '../memorySnapshot';
import { collectOutputs } from './outputs';
import { buildScenario } from './scenario';

// golden.json holds every output of the scenario, recorded on the code before the v12 storage
// change, and v25-backup.json the scenario's database as v25 exported it (the oldest restorable,
// decisions §56, had no other change to its rows). Storage changes must leave every output
// alone, however the data got there (decisions §19).
// `UPDATE_GOLDEN=1 pnpm test tests/golden` re-records golden.json and saves a backup of the
// current version: only on code known to be right.
const GOLDEN = join(import.meta.dirname, 'golden.json');
const V25_BACKUP = join(import.meta.dirname, 'v25-backup.json');

// The scenario is a whole database in fake-indexeddb: ~0.5s alone, but several seconds when
// the full suite's workers compete for CPU, which overran the 5s default.
vi.setConfig({ testTimeout: 30_000 });

const golden = () => JSON.parse(readFileSync(GOLDEN, 'utf8'));

/** Items are in the v12 shape: no URLs or defaults, and their bands' hosts stored. */
async function expectSlim(target: CraterDb): Promise<void> {
  const items = await target.items.toArray();
  expect(items.length).toBeGreaterThan(0);
  expect(items.filter((item) => 'url' in item || 'fetchedAt' in item)).toEqual([]);
  expect(items.filter((item) => item.albumKey === null || item.tags?.length === 0)).toEqual([]);
  expect(await target.bands.count()).toBeGreaterThan(0);
}

const v25Backup = () => new Blob([readFileSync(V25_BACKUP)]);
// `tagsRead` (decisions §44) is newer than the v11 data and only says a release page was read.
const outputsOf = async (target: CraterDb) =>
  JSON.parse(
    JSON.stringify(await collectOutputs(target), (key, value) =>
      key === 'tagsRead' ? undefined : value,
    ),
  );

let db: CraterDb;
let name: string;

beforeEach(() => {
  name = `golden-${crypto.randomUUID()}`;
  db = new CraterDb(name);
});

afterEach(async () => {
  await db.delete();
});

it('every recommender answers as recorded', async () => {
  await db.open();
  await buildScenario(db);
  await expectSlim(db);
  expect(await db.fanOwnership.count()).toBeGreaterThan(0);
  const outputs = await outputsOf(db);
  if (process.env.UPDATE_GOLDEN || !existsSync(GOLDEN)) {
    writeFileSync(GOLDEN, `${JSON.stringify(outputs, null, 1)}\n`);
  }
  expect(outputs).toEqual(golden());
});

it('answers the same after importing a v25 backup', async () => {
  await db.open();
  await importDatabase(db, v25Backup(), memorySnapshot().store, async () => undefined);
  await expectSlim(db);
  expect(await outputsOf(db)).toEqual(golden());
});

it('answers the same after a gzipped round trip', async () => {
  await db.open();
  await buildScenario(db);
  const { file } = await exportDatabase(db);
  const copy = new CraterDb(`${name}-copy`);
  await copy.open();
  await importDatabase(copy, file, memorySnapshot().store, async () => undefined);
  expect(await outputsOf(copy)).toEqual(golden());
  await copy.delete();
});

it.skipIf(!process.env.UPDATE_GOLDEN)('saves the scenario as a backup fixture', async () => {
  await db.open();
  await buildScenario(db);
  const { file } = await exportDatabase(db);
  writeFileSync(
    join(import.meta.dirname, `v${db.verno}-backup.json`),
    await (await readBackup(file)).text(),
  );
});
