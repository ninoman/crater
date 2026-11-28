// When a stack earns the collapsed sidebar's "<name> is ready" callout (decisions §32, like §30).

import type { StackReadStatus } from '../shared/scan';
import type { StackSummary } from '../shared/stacks';

/** Still reading, queued, or held by the budget: its picks will change. */
export function isReading(status: StackReadStatus): boolean {
  return status.reading > 0 || status.ahead > 0 || status.waitingForBudget;
}

/**
 * `watched`: stacks seen reading, kept across pages. Returns what to keep watching, and the first
 * watched stack that has finished, which earns the callout. Gone stacks stop being watched.
 */
export function stackReadyChange(
  watched: readonly number[],
  stacks: readonly StackSummary[],
): { watched: number[]; ready: StackSummary | null } {
  const byId = new Map(stacks.map((stack) => [stack.id, stack]));
  const kept = watched.filter((id) => byId.has(id));
  const next = [
    ...kept,
    ...stacks.filter((s) => isReading(s.status) && !kept.includes(s.id)).map((s) => s.id),
  ];
  const ready =
    kept.map((id) => byId.get(id)).find((s) => s !== undefined && !isReading(s.status)) ?? null;
  return { watched: next, ready };
}
