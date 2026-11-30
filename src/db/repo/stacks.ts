// Saved stacks and tag stacks, one table (decisions §33). A tag stack's releases and name come
// from its tag; only its mode, mutes and openedAt are stored.

import type { ItemKey } from '../../bandcamp';
import type { CraterDb, StackMode, StackRecord } from '../schema';
import { dropStackJobs } from './queue';

type OwnStack = Extract<StackRecord, { kind: 'own' }>;
type TagStack = Extract<StackRecord, { kind: 'tag' }>;

/** Own stacks unopened this long sink below the rest in the picker. */
export const STALE_STACK_MS = 30 * 24 * 60 * 60 * 1000;

export function getStack(db: CraterDb, id: number): Promise<StackRecord | undefined> {
  return db.stacks.get(id);
}

/** Own stacks first (newest first, stale ones last), then tag stacks. */
export async function listStacks(db: CraterDb, now: number): Promise<StackRecord[]> {
  const rows = await db.stacks.toArray();
  const own = rows.filter((row): row is OwnStack => row.kind === 'own');
  const fresh = (row: OwnStack) => now - row.openedAt < STALE_STACK_MS;
  own.sort(
    (a, b) => Number(fresh(b)) - Number(fresh(a)) || b.updatedAt - a.updatedAt || b.id - a.id,
  );
  return [...own, ...rows.filter((row): row is TagStack => row.kind === 'tag')];
}

export async function createStack(
  db: CraterDb,
  name: string,
  items: ItemKey[],
  now: number,
): Promise<StackRecord> {
  const row: Omit<OwnStack, 'id'> = {
    kind: 'own',
    name,
    items: [...new Set(items)],
    mode: 'common-ground',
    muted: [],
    openedAt: now,
    updatedAt: now,
  };
  return { ...row, id: await db.stacks.add(row as StackRecord) };
}

/** Every tag is a stack, so a new tag shows in the picker before it's opened. */
export function ensureTagStacks(db: CraterDb, now: number): Promise<void> {
  return db.transaction('rw', [db.stacks, db.tags], async () => {
    const [tagIds, rows] = await Promise.all([
      db.tags.toCollection().primaryKeys(),
      db.stacks.where('tagId').notEqual(-1).toArray(),
    ]);
    const linked = new Set(rows.flatMap((row) => (row.kind === 'tag' ? [row.tagId] : [])));
    const missing = tagIds.filter((tagId) => !linked.has(tagId)).map(newTagStack(now));
    if (missing.length > 0) await db.stacks.bulkAdd(missing as StackRecord[]);
  });
}

const newTagStack =
  (now: number) =>
  (tagId: number): Omit<TagStack, 'id'> => ({
    kind: 'tag',
    tagId,
    mode: 'common-ground',
    muted: [],
    openedAt: now,
    updatedAt: now,
  });

/** The tag's stack, made on first open. Null when the tag doesn't exist. */
export function getOrCreateTagStack(
  db: CraterDb,
  tagId: number,
  now: number,
): Promise<StackRecord | null> {
  return db.transaction('rw', [db.stacks, db.tags], async () => {
    const existing = await db.stacks.where('tagId').equals(tagId).first();
    if (existing) return existing;
    if (!(await db.tags.get(tagId))) return null;
    const row = newTagStack(now)(tagId);
    return { ...row, id: await db.stacks.add(row as StackRecord) };
  });
}

/** Applies `change` to a row in one transaction. False when the row is gone. */
async function edit(
  db: CraterDb,
  id: number,
  change: (row: StackRecord) => boolean,
  now: number | null,
): Promise<boolean> {
  return db.transaction('rw', db.stacks, async () => {
    const row = await db.stacks.get(id);
    if (!row || !change(row)) return false;
    if (now !== null) row.updatedAt = now;
    await db.stacks.put(row);
    return true;
  });
}

/** Adds a release to an own stack. A tag stack grows by tagging, so it's refused. */
export function addStackItem(db: CraterDb, id: number, key: ItemKey, now: number) {
  return edit(
    db,
    id,
    (row) => {
      if (row.kind !== 'own') return false;
      if (!row.items.includes(key)) row.items.push(key);
      return true;
    },
    now,
  );
}

export function removeStackItem(db: CraterDb, id: number, key: ItemKey, now: number) {
  return edit(
    db,
    id,
    (row) => {
      if (row.kind !== 'own') return false;
      row.items = row.items.filter((item) => item !== key);
      return true;
    },
    now,
  );
}

export function renameStack(db: CraterDb, id: number, name: string, now: number) {
  const trimmed = name.trim();
  return edit(
    db,
    id,
    (row) => {
      if (row.kind !== 'own' || !trimmed) return false;
      row.name = trimmed;
      return true;
    },
    now,
  );
}

/** Hides a pick in this stack only (decisions §33). */
export function setStackMuted(db: CraterDb, id: number, key: ItemKey, muted: boolean) {
  return edit(
    db,
    id,
    (row) => {
      row.muted = row.muted.filter((item) => item !== key);
      if (muted) row.muted.push(key);
      return true;
    },
    null,
  );
}

export function setStackMode(db: CraterDb, id: number, mode: StackMode) {
  return edit(
    db,
    id,
    (row) => {
      row.mode = mode;
      return true;
    },
    null,
  );
}

export function touchStackOpened(db: CraterDb, id: number, now: number) {
  return edit(
    db,
    id,
    (row) => {
      row.openedAt = now;
      return true;
    },
    null,
  );
}

/** Deletes stacks and the reads they queued. Call inside a transaction on `stacks` and `queue`. */
async function dropStacks(db: CraterDb, ids: readonly number[]): Promise<void> {
  await db.stacks.bulkDelete([...ids]);
  for (const id of ids) await dropStackJobs(db, id);
}

export function deleteStack(db: CraterDb, id: number): Promise<void> {
  return db.transaction('rw', [db.stacks, db.queue], () => dropStacks(db, [id]));
}

/** Drops a deleted tag's stack; returns its id. Call inside a transaction on `stacks`, `queue`. */
export async function dropTagStack(db: CraterDb, tagId: number): Promise<number[]> {
  const ids = await db.stacks.where('tagId').equals(tagId).primaryKeys();
  await dropStacks(db, ids);
  return ids;
}

/** Drops tag stacks whose tag is gone. Call inside a transaction on `stacks`, `tags`, `queue`. */
export async function dropOrphanTagStacks(db: CraterDb): Promise<void> {
  const tagIds = new Set(await db.tags.toCollection().primaryKeys());
  const orphans = (await db.stacks.where('tagId').notEqual(-1).toArray()).filter(
    (row) => row.kind === 'tag' && !tagIds.has(row.tagId),
  );
  await dropStacks(
    db,
    orphans.map((row) => row.id),
  );
}

/** The stacks a release is in: own stacks holding it, and its tags' stacks. */
export function stacksWithItem(db: CraterDb, key: ItemKey): Promise<number[]> {
  return db.transaction('r', [db.stacks, db.itemTags], async () => {
    const tagIds = (await db.itemTags.get(key))?.tagIds ?? [];
    return (await db.stacks.toArray())
      .filter((row) => (row.kind === 'own' ? row.items.includes(key) : tagIds.includes(row.tagId)))
      .map((row) => row.id);
  });
}

/** A stack's name and releases: its own, or its tag's. Null for a tag stack whose tag is gone. */
export async function stackContents(
  db: CraterDb,
  row: StackRecord,
): Promise<{ name: string; items: ItemKey[] } | null> {
  if (row.kind === 'own') return { name: row.name, items: row.items };
  return db.transaction('r', [db.tags, db.itemTags], async () => {
    const tag = await db.tags.get(row.tagId);
    if (!tag) return null;
    const items = await db.itemTags.where('tagIds').equals(row.tagId).primaryKeys();
    return { name: tag.name, items };
  });
}
