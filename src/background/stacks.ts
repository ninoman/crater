// Wires stacks to the scanner and the tabs: handler deps, and the throttled `stackPicks` push.

import { FAN_PAGE_PATTERNS, RELEASE_PAGE_PATTERNS } from '../bandcamp';
import type { ItemKey } from '../bandcamp';
import { db, getMe, getStack, stacksWithItem } from '../db';
import { broadcastToTabs } from '../shared/messages';
import type { StackReadStatus, StackRelease } from '../shared/scan';
import { loadSettings } from '../shared/settings';
import { STACKS_ARMED_KEY } from '../shared/stacks';
import { cartKeys } from './cartStore';
import { computeStackPicks } from './recommend/stackPicks';
import type { StackDeps } from './stackHandlers';
import { budgetExhausted } from './scanner/budget';
import { kickScanner } from './scanner';
import { chromeScannerStore } from './scanner/state';
import { chromeStackLine, forgetStacks, queueStackRead, stackReadStatuses } from './scanner/stacks';
import { createThrottle } from './throttle';
import { LATELY_HALF_LIFE_MONTHS } from './recommend/crateMateLimits';

/** A reading stack is re-scored at most this often: a few times a minute. */
export const STACK_PUSH_MS = 20_000;

/**
 * Reads a stack's unread releases in the background, within caps (decisions §36): up to 5 per
 * call, each one's top 100 supporters with quick reads only, at most 3 stacks at once.
 */
export async function readStack(stackId: number, releases: StackRelease[]): Promise<void> {
  await queueStackRead(db, chromeStackLine, stackId, releases, Date.now());
  kickScanner();
}

export async function armReadyCallout(stackId: number): Promise<void> {
  const stored: unknown = (await chrome.storage.local.get(STACKS_ARMED_KEY))[STACKS_ARMED_KEY];
  const armed = Array.isArray(stored) ? stored.filter((id) => id !== stackId) : [];
  await chrome.storage.local.set({ [STACKS_ARMED_KEY]: [...armed, stackId] });
}

export async function getStackReadStatuses(
  stacks: readonly { stackId: number; releases: StackRelease[] }[],
): Promise<StackReadStatus[]> {
  const [state, settings] = await Promise.all([chromeScannerStore.load(), loadSettings()]);
  const now = Date.now();
  const spent = budgetExhausted(state.budget, settings.dailyRequestBudget, now);
  return stackReadStatuses(db, chromeStackLine, stacks, now, spent);
}

export async function getStackReadStatus(
  stackId: number,
  releases: StackRelease[],
): Promise<StackReadStatus> {
  const [status] = await getStackReadStatuses([{ stackId, releases }]);
  if (!status) throw new Error('One stack in, one status out.');
  return status;
}

/** Deleted stacks: their places in the reading line go to the next ones. */
export async function forgetStackReads(stackIds: readonly number[]): Promise<void> {
  if (stackIds.length === 0) return;
  await forgetStacks(db, chromeStackLine, stackIds, Date.now());
  kickScanner();
}

export const stackDeps: StackDeps = {
  context: async () => {
    const [me, settings, inCart] = await Promise.all([getMe(db), loadSettings(), cartKeys()]);
    return {
      meFanId: me?.fanId ?? null,
      followingBoost: settings.followingBoost,
      ignoreCompilations: settings.ignoreCompilations,
      latelyHalfLifeMonths: LATELY_HALF_LIFE_MONTHS,
      inCart,
      now: Date.now(),
      readStatus: getStackReadStatus,
    };
  },
  readStack,
  readStatus: getStackReadStatus,
  readStatuses: getStackReadStatuses,
  forgetStacks: forgetStackReads,
  armReadyCallout,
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
