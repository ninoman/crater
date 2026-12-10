// When the collapsed sidebar says a stack is ready.
import { describe, expect, it } from 'vitest';
import { status, summary } from '../content/stack/stackFixtures';
import type { StackSummary } from '../shared/stacks';
import { type ReadyWatch, stackReadyChange } from './stackReadyRule';

const reading = summary({ id: 1, status: status({ reading: 2 }) });
const queued = summary({ id: 1, status: status({ ahead: 1 }) });
const budget = summary({ id: 1, status: status({ waitingForBudget: true }) });
const done = summary({ id: 1 });

/** Lists the stack through each status in turn, as pages would, and counts callouts. */
function callouts(armed: number[], lists: StackSummary[]): number {
  let watch: ReadyWatch = { armed, awaited: [] };
  let count = 0;
  for (const stack of lists) {
    const { ready, ...next } = stackReadyChange(watch, [stack], null);
    if (ready) {
      count++;
      next.awaited = next.awaited.filter((id) => id !== ready.id); // as the hook does on show
    }
    watch = next;
  }
  return count;
}

describe('stackReadyChange', () => {
  it('calls out a read you started, once', () => {
    expect(callouts([1], [reading, done, done])).toBe(1);
  });

  it('stays quiet on a budget wait or a refresh you did not start', () => {
    expect(callouts([], [budget, done])).toBe(0);
    expect(callouts([], [reading, done])).toBe(0);
  });

  it('does not repeat after it has shown, whatever the scanner re-reads', () => {
    expect(callouts([1], [reading, done, budget, done, reading, done])).toBe(1);
  });

  it('waits through the queue and the budget', () => {
    expect(callouts([1], [queued, budget])).toBe(0);
    expect(callouts([1], [queued, budget, done])).toBe(1);
  });

  it('ignores a list from before the read', () => {
    expect(callouts([1], [done, reading, done])).toBe(1);
  });

  it('keeps awaiting a reading stack on screen, and drops it unannounced once done', () => {
    const watch = { armed: [], awaited: [1] };
    expect(stackReadyChange(watch, [reading], 1).awaited).toEqual([1]);
    expect(stackReadyChange(watch, [done], 1)).toEqual({ armed: [], awaited: [], ready: null });
  });

  it('forgets a deleted stack', () => {
    expect(stackReadyChange({ armed: [2], awaited: [1] }, [], null)).toEqual({
      armed: [],
      awaited: [],
      ready: null,
    });
  });
});
