// Message handlers for stacks (decisions §36). Edits route to the stacks repo; picks to
// recommend/stackPicks; reading to the scanner, injected so tests can stand in for it.

import {
  addStackItem,
  createStack,
  type CraterDb,
  deleteStack,
  dropStackJobs,
  ensureTagStacks,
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
import { isReading, type StackSummary } from '../shared/stacks';
import { computeStackPicks, type StackPicksContext, stackReleases } from './recommend/stackPicks';

export type StackHandlers = Pick<
  MessageHandlers,
  | 'getStackPicks'
  | 'listStacks'
  | 'createStack'
  | 'addStackItem'
  | 'removeStackItem'
  | 'duplicateStack'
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
  readStatuses: (
    stacks: readonly { stackId: number; releases: StackRelease[] }[],
  ) => Promise<StackReadStatus[]>;
  /** Deleted stacks leave the reading line. */
  forgetStacks: (stackIds: readonly number[]) => Promise<void>;
  /** You started a read, so its stack may call out when done. */
  armReadyCallout: (stackId: number) => Promise<void>;
  now: () => number;
}

export function stackHandlers(db: CraterDb, deps: StackDeps): StackHandlers {
  type Found = { row: StackRecord; name: string; releases: StackRelease[]; count: number };
  const find = async (row: StackRecord): Promise<Found | null> => {
    const found = await stackReleases(db, row);
    return found && { row, name: found.name, releases: found.releases, count: found.total };
  };
  const toSummary = ({ row, name, count }: Found, status: StackReadStatus): StackSummary => {
    const base = {
      id: row.id,
      name,
      releases: count,
      mode: row.mode,
      openedAt: row.openedAt,
      updatedAt: row.updatedAt,
      status,
    };
    return row.kind === 'own'
      ? { ...base, kind: 'own', stale: deps.now() - row.openedAt >= STALE_STACK_MS }
      : { ...base, kind: 'tag', tagId: row.tagId };
  };
  const summary = async (row: StackRecord): Promise<StackSummary | null> => {
    const found = await find(row);
    return found && toSummary(found, await deps.readStatus(row.id, found.releases));
  };
  const must = async (row: StackRecord): Promise<StackSummary> => {
    const made = await summary(row);
    if (!made) throw new Error(`Stack ${row.id} has no contents.`);
    return made;
  };

  return {
    getStackPicks: async ({ stackId, hideHeard }) => {
      const row = await getStack(db, stackId);
      return row ? computeStackPicks({ db, ...(await deps.context()) }, row, hideHeard) : null;
    },
    listStacks: async () => {
      await ensureTagStacks(db, deps.now());
      const rows = await listStacks(db, deps.now());
      const found = (await Promise.all(rows.map(find))).filter((f) => f !== null);
      const statuses = await deps.readStatuses(
        found.map(({ row, releases }) => ({ stackId: row.id, releases })),
      );
      return found.flatMap((f, i) => {
        const status = statuses[i];
        return status ? [toSummary(f, status)] : [];
      });
    },
    createStack: async ({ itemKeys, name }) => {
      const first = itemKeys[0];
      const artist = first ? (await getDisplayItems(db, [first])).get(first)?.artist : undefined;
      const chosen = name?.trim() || artist || 'Stack';
      return must(await createStack(db, chosen, itemKeys, deps.now()));
    },
    addStackItem: ({ stackId, itemKey }) => addStackItem(db, stackId, itemKey, deps.now()),
    removeStackItem: async ({ stackId, itemKey }) => {
      const removed = await removeStackItem(db, stackId, itemKey, deps.now());
      await dropStackJobs(db, stackId, itemKey);
      return removed;
    },
    duplicateStack: async ({ stackId }) => {
      const row = await getStack(db, stackId);
      const contents = row && (await stackContents(db, row));
      if (!contents) return null;
      return must(await createStack(db, `${contents.name} copy`, contents.items, deps.now()));
    },
    renameStack: ({ stackId, name }) => renameStack(db, stackId, name, deps.now()),
    deleteStack: async ({ stackId }) => {
      await deleteStack(db, stackId);
      await deps.forgetStacks([stackId]);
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
      const status = await deps.readStatus(stackId, found.releases);
      if (isReading(status)) await deps.armReadyCallout(stackId);
      return status;
    },
  };
}
