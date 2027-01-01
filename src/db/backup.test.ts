import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { memorySnapshot } from '../../tests/memorySnapshot';
import { exportDatabase, importDatabase } from './backup';
import { readBackup } from './gzip';
import { clearAllData } from './repo';
import type { CatalogRecord } from '../shared/catalog';
import { CraterDb, TABLES_NOT_BACKED_UP } from './schema';

const noPhase = async () => {};

/** An exported backup's JSON, unzipped. */
const jsonText = async (file: Blob) => (await readBackup(file)).text();

let db: CraterDb;

async function seed(target: CraterDb): Promise<void> {
  await target.fans.put({
    fanId: 1,
    username: 'a',
    name: 'A',
    imageId: null,
    collectionSize: 2,
    scannedItems: 2,
    collectionFetchedAt: 10,
    status: 'done',
    lastSeenAt: 10,
  });
  await target.fanOwnership.put({
    fanId: 1,
    itemIds: new Float64Array([1]),
    matchIds: new Float64Array([1]),
    addedAt: new Float64Array([Number.NaN]),
  });
  await target.fanMatches.put({
    fanId: 1,
    matchIds: new Float64Array([1]),
    trackIds: new Float64Array(),
    partialIds: new Float64Array(),
    matchTimes: new Float64Array([0]),
  });
  await target.me.put({ id: 'self', fanId: 1, username: 'a', syncedAt: 5 });
  await target.tags.put({ id: 7, name: 'Ambient', nameKey: 'ambient' });
  await target.following.put({
    kind: 'band',
    id: 9,
    name: 'B',
    url: 'https://b.bandcamp.com',
    imageId: null,
    location: null,
    followedAt: 1,
    tagIds: [7],
    unfollowed: false,
  });
  await target.queue.put({
    kind: 'fan',
    target: '1',
    priority: 1,
    rank: 0,
    attempts: 0,
    nextAttemptAt: 0,
    cursor: null,
  });
}

async function snapshot(target: CraterDb) {
  return Object.fromEntries(
    await Promise.all(target.tables.map(async (t) => [t.name, await t.toArray()] as const)),
  );
}

beforeEach(async () => {
  db = new CraterDb('backup-test');
  await db.open();
});

afterEach(async () => {
  db.close();
  await db.delete();
});

describe('backup round trip', () => {
  it('restores every table after a clear', async () => {
    await seed(db);
    await db.catalogs.put({
      source: 'search:band:x',
      readAt: 1,
      kind: 'bands',
      hits: [],
    } satisfies CatalogRecord);
    const before = { ...(await snapshot(db)), catalogs: [] };
    const { file, summary } = await exportDatabase(db);
    // The catalogues cache is left out: it refills itself.
    expect(summary).toEqual({ tables: db.tables.length - TABLES_NOT_BACKED_UP.length, rows: 7 });

    await clearAllData(db);
    const restored = await importDatabase(db, file, memorySnapshot().store, noPhase);

    expect(restored).toEqual(summary);
    expect(await snapshot(db)).toEqual(before);
  });

  it('replaces rows that are not in the file', async () => {
    await seed(db);
    const { file } = await exportDatabase(db);
    await db.tags.put({ id: 8, name: 'Extra', nameKey: 'extra' });

    await importDatabase(db, file, memorySnapshot().store, noPhase);

    expect(await db.tags.toArray()).toEqual([{ id: 7, name: 'Ambient', nameKey: 'ambient' }]);
  });
});

describe('a write landing mid-import', () => {
  it("is replaced by the file's row instead of failing the import", async () => {
    await seed(db);
    const { file } = await exportDatabase(db);
    // Another page's write lands right after the table is emptied.
    const proto = Object.getPrototypeOf(db.tags) as { clear: () => Promise<void> };
    const clear = proto.clear;
    proto.clear = async function (this: { name: string }) {
      await clear.call(this);
      if (this.name === 'tags') await db.tags.put({ id: 7, name: 'Stray', nameKey: 'stray' });
    };

    try {
      await importDatabase(db, file, memorySnapshot().store, noPhase);
    } finally {
      proto.clear = clear;
    }

    expect(await db.tags.toArray()).toEqual([{ id: 7, name: 'Ambient', nameKey: 'ambient' }]);
  });
});

describe('a tag stack made mid-import', () => {
  it("is replaced by the file's stack instead of clashing on its tag", async () => {
    await seed(db);
    const stack = {
      kind: 'tag',
      tagId: 7,
      mode: 'lately',
      muted: [],
      openedAt: 1,
      updatedAt: 1,
    } as const;
    await db.stacks.put({ id: 3, ...stack, muted: [] });
    const { file } = await exportDatabase(db);
    // A Stack tab opened mid-import runs ensureTagStacks once the tags are back.
    const proto = Object.getPrototypeOf(db.stacks) as { clear: () => Promise<void> };
    const clear = proto.clear;
    proto.clear = async function (this: { name: string }) {
      await clear.call(this);
      if (this.name === 'stacks') {
        proto.clear = clear;
        await db.stacks.put({ id: 4, ...stack, muted: [], mode: 'common-ground' });
      }
    };

    try {
      await importDatabase(db, file, memorySnapshot().store, noPhase);
    } finally {
      proto.clear = clear;
    }

    expect(await db.stacks.toArray()).toEqual([{ id: 3, ...stack }]);
  });
});

describe('import phases', () => {
  it('walks snapshotting, writing, cleanup and clears', async () => {
    await seed(db);
    const { file } = await exportDatabase(db);
    const phases: unknown[] = [];

    await importDatabase(db, file, memorySnapshot().store, async (phase) => {
      phases.push(phase);
    });

    expect(phases).toEqual(['snapshotting', 'writing', 'cleanup', null]);
  });
});

describe('a v25 backup', () => {
  it('imports, skipping the ownership tables v26 dropped', async () => {
    await seed(db);
    const { file } = await exportDatabase(db);
    const json = JSON.parse(await jsonText(file));
    json.data.databaseVersion = 25;
    json.data.tables.push({ name: 'ownership', schema: '[fanId+itemKey],matchKey', rowCount: 1 });
    json.data.data.push({
      tableName: 'ownership',
      inbound: true,
      rows: [{ fanId: 1, itemKey: 'a1', matchKey: 'a1', addedAt: null }],
    });
    await clearAllData(db);

    await importDatabase(db, new Blob([JSON.stringify(json)]), memorySnapshot().store, noPhase);

    expect(await db.fanOwnership.count()).toBe(1);
    expect(db.tables.map((table) => table.name)).not.toContain('ownership');
  });

  it('is refused when made before the move into the packed tables finished', async () => {
    await seed(db);
    const { file } = await exportDatabase(db);
    const json = JSON.parse(await jsonText(file));
    json.data.databaseVersion = 25;
    json.data.tables.push({ name: 'ownershipMigration', schema: 'id', rowCount: 1 });
    json.data.data.push({
      tableName: 'ownershipMigration',
      inbound: true,
      rows: [{ id: 'state', phase: 'copy', after: 0 }],
    });

    await expect(
      importDatabase(db, new Blob([JSON.stringify(json)]), memorySnapshot().store, noPhase),
    ).rejects.toThrow('still converting');
  });
});

describe('a v22 backup', () => {
  it('imports without the stacks table v23 added', async () => {
    await seed(db);
    await db.stacks.put({
      id: 1,
      kind: 'own',
      name: 'Dub',
      items: [],
      mode: 'common-ground',
      muted: [],
      openedAt: 1,
      updatedAt: 1,
    });
    const { file } = await exportDatabase(db);
    const json = JSON.parse(await jsonText(file));
    json.data.databaseVersion = 22;
    json.data.tables = json.data.tables.filter((t: { name: string }) => t.name !== 'stacks');
    json.data.data = json.data.data.filter((t: { tableName: string }) => t.tableName !== 'stacks');
    await clearAllData(db);

    await importDatabase(db, new Blob([JSON.stringify(json)]), memorySnapshot().store, noPhase);

    expect(await db.tags.count()).toBe(1);
    expect(await db.stacks.count()).toBe(0);
  });
});

describe('refused files', () => {
  it('refuses a newer schema version and keeps the data', async () => {
    await seed(db);
    const before = await snapshot(db);
    const { file } = await exportDatabase(db);
    const json = JSON.parse(await jsonText(file));
    json.data.databaseVersion = db.verno + 1;

    await expect(
      importDatabase(db, new Blob([JSON.stringify(json)]), memorySnapshot().store, noPhase),
    ).rejects.toThrow('newer version');
    expect(await snapshot(db)).toEqual(before);
  });

  it('refuses a backup from before v21, when ownership was packed', async () => {
    await seed(db);
    const { file } = await exportDatabase(db);
    const json = JSON.parse(await jsonText(file));
    json.data.databaseVersion = 20;

    await expect(
      importDatabase(db, new Blob([JSON.stringify(json)]), memorySnapshot().store, noPhase),
    ).rejects.toThrow('before November 2026');
  });

  it('changes nothing for a file cut off mid-rows', async () => {
    await seed(db);
    const before = await snapshot(db);
    const { file } = await exportDatabase(db);
    const text = await jsonText(file);

    await expect(
      importDatabase(
        db,
        // Halfway lands inside the rows; the empty tables at the end make up the last fifth.
        new Blob([text.slice(0, Math.floor(text.length * 0.5))]),
        memorySnapshot().store,
        noPhase,
      ),
    ).rejects.toThrow('damaged');
    expect(await snapshot(db)).toEqual(before);
  });

  it('changes nothing for a file that is not a backup', async () => {
    await seed(db);
    const before = await snapshot(db);

    await expect(
      importDatabase(db, new Blob(['{"tags":[]}']), memorySnapshot().store, noPhase),
    ).rejects.toThrow("isn't a Crater backup");
    await expect(
      importDatabase(db, new Blob(['not json']), memorySnapshot().store, noPhase),
    ).rejects.toThrow();
    expect(await snapshot(db)).toEqual(before);
  });
});

describe('all or nothing', () => {
  /** Passes the header and the read-through, then fails mid-write on the unique tag name. */
  async function failingWriteFile(): Promise<Blob> {
    const other = new CraterDb('backup-source');
    await other.open();
    await other.tags.bulkPut([
      { id: 1, name: 'One', nameKey: 'dup' },
      { id: 2, name: 'Two', nameKey: 'dup2' },
    ]);
    await other.fans.put({
      fanId: 50,
      username: 'z',
      name: 'Z',
      imageId: null,
      collectionSize: null,
      scannedItems: 0,
      collectionFetchedAt: null,
      status: 'queued',
      lastSeenAt: 1,
    });
    const text = (await jsonText((await exportDatabase(other)).file)).replace('"dup2"', '"dup"');
    other.close();
    await other.delete();
    return new Blob([text]);
  }

  it('restores the old data when the write fails part-way', async () => {
    await seed(db);
    const before = await snapshot(db);
    const { store, held } = memorySnapshot();
    const phases: unknown[] = [];

    await expect(
      importDatabase(db, await failingWriteFile(), store, async (phase) => {
        phases.push(phase);
      }),
    ).rejects.toThrow('Your previous data was restored');

    expect(await snapshot(db)).toEqual(before);
    expect(held()).toBeNull();
    expect(phases).toEqual(['snapshotting', 'writing', null]);
  });

  it('keeps the snapshot when restoring fails too', async () => {
    await seed(db);
    const { store, held } = memorySnapshot({
      load: async () => {
        throw new Error('gone');
      },
    });

    await expect(importDatabase(db, await failingWriteFile(), store, noPhase)).rejects.toThrow(
      "couldn't be restored automatically",
    );
    expect(held()).not.toBeNull();
  });

  it('touches nothing when the safety copy cannot be saved', async () => {
    await seed(db);
    const { file } = await exportDatabase(db);
    const before = await snapshot(db);
    await db.tags.put({ id: 8, name: 'Extra', nameKey: 'extra' });
    const withExtra = await snapshot(db);
    const { store } = memorySnapshot({
      save: async () => {
        throw new Error('disk full');
      },
    });

    await expect(importDatabase(db, file, store, noPhase)).rejects.toThrow('nothing was changed');
    expect(await snapshot(db)).toEqual(withExtra);
    expect(withExtra).not.toEqual(before);
  });
});
