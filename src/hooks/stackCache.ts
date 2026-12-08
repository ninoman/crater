// What the Stack tab last showed, so reopening it is instant while fresh data loads.
// Picks are kept for one stack only: reopening the active stack is the common case.
import {
  STACK_LIST_CACHE_KEY,
  STACK_PICKS_CACHE_KEY,
  type StackPicksResult,
  type StackSummary,
} from '../shared/stacks';

const KEY = STACK_PICKS_CACHE_KEY;

export async function readCachedPicks(stackId: number): Promise<StackPicksResult | null> {
  const stored = (await chrome.storage.local.get(KEY))[KEY] as StackPicksResult | undefined;
  // An entry in the older `{ result, receivedAt }` shape has no `stackId`, so it is skipped.
  return stored?.stackId === stackId ? stored : null;
}

export function cachePicks(result: StackPicksResult): void {
  chrome.storage.local.set({ [KEY]: result }).catch(() => undefined);
}

const LIST_KEY = STACK_LIST_CACHE_KEY;

/** The stack list last shown: on a release page `listStacks` waits behind Also bought's scoring. */
export async function readCachedStacks(): Promise<StackSummary[] | null> {
  return (
    ((await chrome.storage.local.get(LIST_KEY))[LIST_KEY] as StackSummary[] | undefined) ?? null
  );
}

export function cacheStacks(stacks: StackSummary[]): void {
  chrome.storage.local.set({ [LIST_KEY]: stacks }).catch(() => undefined);
}
