import './env';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ItemKey } from '../../src/bandcamp';
import { CraterDb } from '../../src/db';
import { loadBackup } from './pipeline';
import { purchaseSessions, runStacksEval, SESSION_GAP_MS } from './stacksPipeline';
import { syntheticBackup } from './syntheticBackup';

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`stacks-eval-test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

describe('runStacksEval on a synthetic backup', () => {
  it('holds out one release per tag and scores every method', async () => {
    await loadBackup(db, await syntheticBackup());
    const result = await runStacksEval(db);
    expect(result.groups).toBe(4);
    expect(result.meanReleases).toBe(9);
    for (const recall of Object.values(result.recall)) {
      expect(recall).toBeGreaterThanOrEqual(0);
      expect(recall).toBeLessThanOrEqual(1);
    }
    expect(result.recall.bestSingle).toBeGreaterThanOrEqual(result.recall.meanSingle);
  });

  it('says so when no tag is on enough releases', async () => {
    await loadBackup(db, await syntheticBackup());
    await db.itemTags.clear();
    await expect(runStacksEval(db)).rejects.toThrow(/No tag/);
  });
});

describe('purchaseSessions', () => {
  const row = (id: number, day: number | null, source = 'collection') => ({
    matchKey: `a${id}` as ItemKey,
    source,
    addedAt: day === null ? null : day * SESSION_GAP_MS,
  });

  it('splits purchases on gaps longer than a session, keeping groups of 4 to 25', () => {
    const rows = [
      ...[1, 2, 3, 4].map((id) => row(id, 0)),
      ...[5, 6, 7].map((id) => row(id, 5)),
      row(8, 5, 'wishlist'),
      row(9, null),
    ];
    const sessions = purchaseSessions(rows);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toHaveLength(4);
  });

  it('leaves out a session bigger than 25 releases', () => {
    const rows = Array.from({ length: 26 }, (_, i) => row(i + 1, 0));
    expect(purchaseSessions(rows)).toEqual([]);
  });
});
