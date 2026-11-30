import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CraterDb } from '../schema';
import {
  addStackItem,
  createStack,
  deleteStack,
  getOrCreateTagStack,
  getStack,
  listStacks,
  removeStackItem,
  renameStack,
  STALE_STACK_MS,
  setStackMode,
  setStackMuted,
  stacksWithItem,
  touchStackOpened,
} from './stacks';
import { enqueue, enqueueAt, fanJob } from './queue';
import { createTag, deleteTag, importTags } from './tags';

let db: CraterDb;

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

describe('own stacks', () => {
  it('creates, adds, removes and renames', async () => {
    const { id } = await createStack(db, 'Dub', ['a1'], 10);
    expect(await addStackItem(db, id, 'a2', 20)).toBe(true);
    await addStackItem(db, id, 'a2', 21);
    await removeStackItem(db, id, 'a1', 22);
    await renameStack(db, id, '  Late night ', 30);

    expect(await getStack(db, id)).toMatchObject({
      kind: 'own',
      name: 'Late night',
      items: ['a2'],
      updatedAt: 30,
      mode: 'common-ground',
    });
  });

  it('mutes, unmutes, sets the mode and touches openedAt without bumping updatedAt', async () => {
    const { id } = await createStack(db, 'Dub', ['a1'], 10);
    await setStackMuted(db, id, 'a9', true);
    await setStackMuted(db, id, 'a9', true);
    await setStackMuted(db, id, 'a8', true);
    await setStackMuted(db, id, 'a9', false);
    await setStackMode(db, id, 'lately');
    await touchStackOpened(db, id, 50);

    expect(await getStack(db, id)).toMatchObject({
      muted: ['a8'],
      mode: 'lately',
      openedAt: 50,
      updatedAt: 10,
    });
  });

  it('drops the reads a deleted stack queued, and sends a fan it took over back', async () => {
    const { id } = await createStack(db, 'Dub', ['a1'], 10);
    await enqueue(db, [{ kind: 'release', target: 'a1', url: 'u', stack: id }], 2, 0);
    await enqueueAt(db, [{ spec: fanJob(7, null), at: 0 }], 3.25);
    await enqueueAt(db, [{ spec: { kind: 'fan', target: '7', via: 'a1', stack: id }, at: 0 }], 2);
    expect(await db.queue.toArray()).toContainEqual(
      expect.objectContaining({ target: '7', priority: 2, stack: id, resumeAt: 3.25 }),
    );

    await deleteStack(db, id);
    const [left, ...rest] = await db.queue.toArray();
    expect(rest).toEqual([]);
    expect(left).toMatchObject({ target: '7', priority: 3.25 });
    expect(left).not.toHaveProperty('stack');
    expect(left).not.toHaveProperty('resumeAt');
  });

  it('deletes, and edits of a missing row return false', async () => {
    const { id } = await createStack(db, 'Dub', [], 10);
    await deleteStack(db, id);

    expect(await getStack(db, id)).toBeUndefined();
    expect(await addStackItem(db, id, 'a1', 11)).toBe(false);
  });
});

describe('tag stacks', () => {
  async function tagId(name: string): Promise<number> {
    const result = await createTag(db, name);
    if (!result.ok) throw new Error(result.reason);
    return result.tag.id;
  }

  it('makes the row on first open and reuses it; refuses edits to releases and name', async () => {
    const tag = await tagId('ambient');
    const first = await getOrCreateTagStack(db, tag, 5);
    const again = await getOrCreateTagStack(db, tag, 9);

    expect(again?.id).toBe(first?.id);
    expect(first).toMatchObject({ kind: 'tag', tagId: tag, openedAt: 5 });
    expect(await addStackItem(db, first?.id ?? 0, 'a1', 6)).toBe(false);
    expect(await renameStack(db, first?.id ?? 0, 'x', 6)).toBe(false);
    expect(await getOrCreateTagStack(db, 999, 5)).toBeNull();
  });

  it('lists the stacks a release is in, own and by tag', async () => {
    const tag = await tagId('ambient');
    await db.itemTags.put({ itemKey: 'a1', tagIds: [tag] });
    const linked = await getOrCreateTagStack(db, tag, 5);
    const own = await createStack(db, 'Dub', ['a1'], 10);
    await createStack(db, 'Other', ['a2'], 10);

    expect((await stacksWithItem(db, 'a1')).sort()).toEqual([linked?.id, own.id].sort());
  });

  it('goes with its tag', async () => {
    const tag = await tagId('ambient');
    await getOrCreateTagStack(db, tag, 5);
    await deleteTag(db, tag);

    expect(await db.stacks.count()).toBe(0);
  });

  it('is dropped after a tag import when its tag is gone', async () => {
    const tag = await tagId('ambient');
    await getOrCreateTagStack(db, tag, 5);
    await db.stacks.put({
      id: 99,
      kind: 'tag',
      tagId: 404,
      mode: 'lately',
      muted: [],
      openedAt: 1,
      updatedAt: 1,
    });
    await createStack(db, 'Own', [], 1);
    await importTags(db, { version: 2, tags: [] }, null);

    expect((await db.stacks.toArray()).map((row) => row.kind).sort()).toEqual(['own', 'tag']);
    expect(await db.stacks.where('tagId').equals(404).count()).toBe(0);
  });
});

describe('listStacks', () => {
  it('lists own stacks newest first, stale ones sunk, then tag stacks', async () => {
    const now = 100 * STALE_STACK_MS;
    const old = await createStack(db, 'old', [], now - 5);
    await touchStackOpened(db, old.id, now - STALE_STACK_MS - 1);
    const a = await createStack(db, 'a', [], now - 20);
    const b = await createStack(db, 'b', [], now - 10);
    const tag = await createTag(db, 'dub');
    if (!tag.ok) throw new Error('tag');
    const tagStack = await getOrCreateTagStack(db, tag.tag.id, now);

    const ids = (await listStacks(db, now)).map((row) => row.id);

    expect(ids).toEqual([b.id, a.id, old.id, tagStack?.id]);
  });
});
