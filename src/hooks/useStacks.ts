import { useCallback, useEffect, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import { onWorkerEvent, sendMessage } from '../shared/messages';
import type { StackSummary } from '../shared/stacks';
import { useActiveStack } from './useSharedValue';

export type StacksView =
  | { state: 'loading' }
  | { state: 'ready'; stacks: StackSummary[] }
  | { state: 'unreachable'; error: string };

export interface StackEdits {
  /** Adds releases to a stack (the active own one by default), or starts one when there's none. */
  add: (itemKeys: readonly ItemKey[], stackId?: number) => Promise<void>;
  /** A new stack of these releases, made active. */
  create: (itemKeys: readonly ItemKey[]) => Promise<void>;
  rename: (stackId: number, name: string) => Promise<void>;
  remove: (stackId: number) => Promise<void>;
  /** The tag's stack, made active. */
  openTag: (tagId: number) => Promise<void>;
}

export interface Stacks extends StackEdits {
  view: StacksView;
  activeId: number | null;
  setActive: (stackId: number | null) => void;
  /** The active stack's summary, once listed. */
  active: StackSummary | null;
}

/**
 * Your stacks for the picker, the active one, and the edits that change them. The list follows
 * the worker's `stackPicks` pushes, which come as stacks read. Own stacks start reading as soon
 * as a release is added; tag stacks wait for *Read these* (§32).
 */
export function useStacks(): Stacks {
  const [view, setView] = useState<StacksView>({ state: 'loading' });
  const [activeId, setActive] = useActiveStack();

  const load = useCallback(
    () =>
      sendMessage('listStacks', {}).then(
        (stacks) => setView({ state: 'ready', stacks }),
        (error: unknown) => setView({ state: 'unreachable', error: String(error) }),
      ),
    [],
  );

  useEffect(() => {
    void load();
    return onWorkerEvent('stackPicks', () => void load());
  }, [load]);

  const create = useCallback(
    async (itemKeys: readonly ItemKey[]) => {
      const made = await sendMessage('createStack', { itemKeys: [...itemKeys] });
      setActive(made.id);
      await sendMessage('readStack', { stackId: made.id });
      await load();
    },
    [setActive, load],
  );

  const active =
    view.state === 'ready' ? (view.stacks.find((stack) => stack.id === activeId) ?? null) : null;
  // Tag stacks grow with their tag, so adding with one active starts a stack of your own.
  const addTo = active?.kind === 'own' ? active.id : undefined;

  const add = useCallback(
    async (itemKeys: readonly ItemKey[], stackId = addTo) => {
      if (stackId === undefined) return create(itemKeys);
      for (const itemKey of itemKeys) await sendMessage('addStackItem', { stackId, itemKey });
      setActive(stackId);
      await sendMessage('readStack', { stackId });
      await load();
    },
    [addTo, create, setActive, load],
  );

  const rename = useCallback(
    async (stackId: number, name: string) => {
      await sendMessage('renameStack', { stackId, name });
      await load();
    },
    [load],
  );

  const remove = useCallback(
    async (stackId: number) => {
      await sendMessage('deleteStack', { stackId });
      if (stackId === activeId) setActive(null);
      await load();
    },
    [activeId, setActive, load],
  );

  const openTag = useCallback(
    async (tagId: number) => {
      const stack = await sendMessage('openTagStack', { tagId });
      if (stack) setActive(stack.id);
      await load();
    },
    [setActive, load],
  );

  return { view, activeId, setActive, active, add, create, rename, remove, openTag };
}
