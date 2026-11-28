import './env';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CraterDb } from '../../src/db';
import { loadBackup } from './pipeline';
import { runStacksEval } from './stacksPipeline';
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
    expect(result.tags).toBe(4);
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
