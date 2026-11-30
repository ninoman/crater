// @vitest-environment jsdom
// Adding to a stack: the active own one, else a new one, which then starts reading (§36).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { summary } from '../content/stack/stackFixtures';
import type { StackSummary } from '../shared/stacks';
import { useStacks } from './useStacks';

let container: HTMLElement;
let root: Root;
let latest: ReturnType<typeof useStacks>;
let stored: Record<string, unknown>;
let listed: StackSummary[];
let sent: { type: string; payload: unknown }[];

function Probe() {
  latest = useStacks();
  return null;
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  stored = {};
  sent = [];
  listed = [summary({ id: 1 }), summary({ id: 2, name: 'dub', kind: 'tag', tagId: 4 })];
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string) => (key in stored ? { [key]: stored[key] } : {}),
        set: async (values: Record<string, unknown>) => void Object.assign(stored, values),
      },
      onChanged: { addListener: () => {}, removeListener: () => {} },
    },
    runtime: {
      sendMessage: async (message: { type: string; payload: unknown }) => {
        sent.push(message);
        if (message.type === 'listStacks') return { ok: true, data: listed };
        if (message.type === 'createStack') return { ok: true, data: summary({ id: 9 }) };
        return { ok: true, data: true };
      },
      onMessage: { addListener: () => {}, removeListener: () => {} },
    },
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const edits = () => sent.filter((m) => m.type !== 'listStacks');

it('adds to the active own stack and reads it', async () => {
  stored.activeStack = 1;
  await act(async () => root.render(<Probe />));
  await act(() => latest.add(['a1', 'a2']));
  expect(edits()).toEqual([
    { type: 'addStackItem', payload: { stackId: 1, itemKey: 'a1' } },
    { type: 'addStackItem', payload: { stackId: 1, itemKey: 'a2' } },
    { type: 'readStack', payload: { stackId: 1 } },
  ]);
});

it('starts a stack when none is active, or a tag stack is', async () => {
  stored.activeStack = 2;
  await act(async () => root.render(<Probe />));
  await act(() => latest.add(['a1']));
  expect(edits()).toEqual([
    { type: 'createStack', payload: { itemKeys: ['a1'] } },
    { type: 'readStack', payload: { stackId: 9 } },
  ]);
  expect(stored.activeStack).toBe(9);
});

it('clears the active stack when it is deleted', async () => {
  stored.activeStack = 1;
  await act(async () => root.render(<Probe />));
  await act(() => latest.remove(1));
  expect(stored.activeStack).toBeNull();
});
