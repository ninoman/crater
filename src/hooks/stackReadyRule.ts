// When a stack earns the collapsed sidebar's "<name> is ready" callout (decisions §59).

import { isReading, type StackSummary } from '../shared/stacks';

export interface ReadyWatch {
  /** Stacks with a read you started, not yet seen reading. */
  armed: number[];
  /** Armed stacks seen reading, kept across pages until they finish. */
  awaited: number[];
}

/**
 * `showing`: the stack on screen in an open Stack tab, which needs no callout. `ready` is the
 * first awaited stack that has finished; the caller stops awaiting it. Gone stacks are dropped.
 */
export function stackReadyChange(
  { armed, awaited }: ReadyWatch,
  stacks: readonly StackSummary[],
  showing: number | null,
): ReadyWatch & { ready: StackSummary | null } {
  const byId = new Map(stacks.map((stack) => [stack.id, stack]));
  const finished = (id: number) => {
    const stack = byId.get(id);
    return stack && !isReading(stack.status) ? stack : undefined;
  };
  const started = armed.filter((id) => {
    const stack = byId.get(id);
    return stack && isReading(stack.status);
  });
  const kept = awaited.filter((id) => byId.has(id) && !(id === showing && finished(id)));
  return {
    // An armed stack still listed as done may be a list from before the read: keep it armed.
    armed: armed.filter((id) => byId.has(id) && !started.includes(id)),
    awaited: [...new Set([...kept, ...started])],
    ready: kept.map(finished).find((stack) => stack !== undefined) ?? null,
  };
}
