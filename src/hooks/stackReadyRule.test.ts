// When the collapsed sidebar says a stack is ready.
import { expect, it } from 'vitest';
import { status, summary } from '../content/stack/stackFixtures';
import { stackReadyChange } from './stackReadyRule';

const reading = summary({ id: 1, status: status({ reading: 2 }) });
const done = summary({ id: 1 });

it('starts watching a stack seen reading, with no callout yet', () => {
  expect(stackReadyChange([], [reading])).toEqual({ watched: [1], ready: null });
});

it('calls out a watched stack once it has read', () => {
  expect(stackReadyChange([1], [done])).toEqual({ watched: [1], ready: done });
});

it('never calls out a stack it never saw reading', () => {
  expect(stackReadyChange([], [done])).toEqual({ watched: [], ready: null });
});

it('keeps waiting while queued or held by the budget', () => {
  const queued = summary({ id: 1, status: status({ ahead: 1 }) });
  const budget = summary({ id: 1, status: status({ waitingForBudget: true }) });
  expect(stackReadyChange([1], [queued]).ready).toBeNull();
  expect(stackReadyChange([1], [budget]).ready).toBeNull();
});

it('stops watching a deleted stack', () => {
  expect(stackReadyChange([1, 2], [])).toEqual({ watched: [], ready: null });
});
