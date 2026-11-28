// Message handlers for stacks (decisions §32). Edits route to the stacks repo; picks to
// recommend/stackPicks; reading to the scanner, injected so tests can stand in for it.

import {
  addStackItem,
  createStack,
  type CraterDb,
  deleteStack,
  getDisplayItems,
  getOrCreateTagStack,
  getStack,
  listStacks,
  removeStackItem,
  renameStack,
  STALE_STACK_MS,
  stackContents,
  setStackMode,
  setStackMuted,
  type StackRecord,
  touchStackOpened,
} from '../db';
import type { MessageHandlers } from '../shared/messages';
import type { StackReadStatus, StackRelease } from '../shared/scan';
import type { StackSummary } from '../shared/stacks';
import { computeStackPicks, type StackPicksContext, stackReleases } from './recommend/stackPicks';

export type StackHandlers = Pick<
  MessageHandlers,
  | 'getStackPicks'
  | 'listStacks'
  | 'createStack'
  | 'addStackItem'
  | 'removeStackItem'
  | 'renameStack'
  | 'deleteStack'
  | 'setStackMuted'
  | 'setStackMode'
  | 'markStackOpened'
  | 'openTagStack'
  | 'readStack'
>;

export interface StackDeps {
  /** Everything but the db for scoring, read fresh per request. */
  context: () => Promise<Omit<StackPicksContext, 'db'>>;
  readStack: (stackId: number, releases: StackRelease[]) => Promise<void>;
  readStatus: (stackId: number, releases: StackRelease[]) => Promise<StackReadStatus>;
  now: () => number;
}

export function stackHandlers(db: CraterDb, deps: StackDeps): StackHandlers {
  const summary = async (row: StackRecord): Promise<StackSummary | null> => {
    const contents = await stackContents(db, row);
    const found = contents && (await stackReleases(db, row));
    if (!contents || !found) return null;
    const base = {
      id: row.id,
      name: contents.name,
      releases: contents.items.length,
      mode: row.mode,
      openedAt: row.openedAt,
      updatedAt: row.updatedAt,
      status: await deps.readStatus(row.id, found.releases),
    };
    return row.kind === 'own'
      ? { ...base, kind: 'own', stale: deps.now() - row.openedAt >= STALE_STACK_MS }
      : { ...base, kind: 'tag', tagId: row.tagId };
  };
  const must = async (row: StackRecord): Promise<StackSummary> => {
    const made = await summary(row);
    if (!made) throw new Error(`Stack ${row.id} has no contents.`);
    return made;
  };

  return {
    getStackPicks: async ({ stackId }) => {
      const row = await getStack(db, stackId);
      return row ? computeStackPicks({ db, ...(await deps.context()) }, row) : null;
    },
    listStacks: async () => {
      const rows = await listStacks(db, deps.now());
      return (await Promise.all(rows.map(summary))).filter((s) => s !== null);
    },
    createStack: async ({ itemKeys, name }) => {
      const first = itemKeys[0];
      const artist = first ? (await getDisplayItems(db, [first])).get(first)?.artist : undefined;
      const chosen = name?.trim() || artist || 'Stack';
      return must(await createStack(db, chosen, itemKeys, deps.now()));
    },
    addStackItem: ({ stackId, itemKey }) => addStackItem(db, stackId, itemKey, deps.now()),
    removeStackItem: ({ stackId, itemKey }) => removeStackItem(db, stackId, itemKey, deps.now()),
    renameStack: ({ stackId, name }) => renameStack(db, stackId, name, deps.now()),
    deleteStack: async ({ stackId }) => {
      await deleteStack(db, stackId);
      return null;
    },
    setStackMuted: ({ stackId, matchKey, muted }) => setStackMuted(db, stackId, matchKey, muted),
    setStackMode: ({ stackId, mode }) => setStackMode(db, stackId, mode),
    markStackOpened: ({ stackId }) => touchStackOpened(db, stackId, deps.now()),
    openTagStack: async ({ tagId }) => {
      const row = await getOrCreateTagStack(db, tagId, deps.now());
      return row ? summary(row) : null;
    },
    readStack: async ({ stackId }) => {
      const row = await getStack(db, stackId);
      const found = row ? await stackReleases(db, row) : null;
      if (!found) return null;
      await deps.readStack(stackId, found.releases);
      return deps.readStatus(stackId, found.releases);
    },
  };
}
