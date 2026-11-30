// Wires stacks to the scanner and the tabs: handler deps, and the throttled `stackPicks` push.

import { FAN_PAGE_PATTERNS, RELEASE_PAGE_PATTERNS } from '../bandcamp';
import type { ItemKey } from '../bandcamp';
import { db, getMe, getStack, stacksWithItem } from '../db';
import { broadcastToTabs } from '../shared/messages';
import { loadSettings } from '../shared/settings';
import { cartKeys } from './cartStore';
import { computeStackPicks } from './recommend/stackPicks';
import { forgetStackReads, getStackReadStatus, getStackReadStatuses, readStack } from './scanner';
import type { StackDeps } from './stackHandlers';
import { createThrottle } from './throttle';

/** A reading stack is re-scored at most this often: a few times a minute. */
export const STACK_PUSH_MS = 20_000;

export const stackDeps: StackDeps = {
  context: async () => {
    const [me, settings, inCart] = await Promise.all([getMe(db), loadSettings(), cartKeys()]);
    return {
      meFanId: me?.fanId ?? null,
      followingBoost: settings.followingBoost,
      ignoreCompilations: settings.ignoreCompilations,
      latelyHalfLifeMonths: settings.latelyHalfLifeMonths,
      inCart,
      now: Date.now(),
      readStatus: getStackReadStatus,
    };
  },
  readStack,
  readStatus: getStackReadStatus,
  readStatuses: getStackReadStatuses,
  forgetStacks: forgetStackReads,
  now: Date.now,
};

/** Release pages and your profile can show the Stack tab; each tab keeps its own stack's push. */
export const stackPush = createThrottle(STACK_PUSH_MS, async (stackId: number) => {
  const row = await getStack(db, stackId);
  const result = row ? await computeStackPicks({ db, ...(await stackDeps.context()) }, row) : null;
  if (result) {
    await broadcastToTabs([...RELEASE_PAGE_PATTERNS, ...FAN_PAGE_PATTERNS], 'stackPicks', result);
  }
});

/** A stack job is done: re-score its stack, and every other stack sharing that release's read. */
export async function onStackJobDone(stackId: number, release: ItemKey | null): Promise<void> {
  stackPush.schedule(stackId);
  if (release === null) return;
  for (const other of await stacksWithItem(db, release)) stackPush.schedule(other);
}
