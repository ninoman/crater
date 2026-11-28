import { useCallback, useEffect, useRef, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import { onWorkerEvent, sendMessage } from '../shared/messages';
import type { StackMode, StackPickRow, StackPicksResult } from '../shared/stacks';
import { inRankOrder, isOutOfOrder, keepOrder } from './keptOrder';
import { type RowActions, useRowActions, withRows } from './rowActions';

export type StackView =
  | { state: 'loading' }
  /** The stack, or its tag, is gone. */
  | { state: 'gone' }
  /** `receivedAt`: when these picks came in, for "updated 2 min ago". */
  | { state: 'ready'; result: StackPicksResult; receivedAt: number }
  | { state: 'unreachable'; error: string };

export interface StackControls extends RowActions {
  view: StackView;
  setMode: (mode: StackMode) => void;
  removeRelease: (itemKey: ItemKey) => void;
  /** "Not for this stack". */
  mute: (matchKey: ItemKey) => void;
  /** "Read these": the stack's unread releases, within the caps. */
  read: () => void;
  /** Null while the rows are in rank order. */
  reorder: (() => void) | null;
  holdOrder: () => void;
}

/**
 * One stack's picks, following the worker's `stackPicks` pushes for it. Runs only while `enabled`
 * (the Stack tab is on screen), and marks the stack opened so it doesn't sink in the picker.
 * As in Also bought, pushes re-sort the rows until a row plays or the list scrolls.
 */
export function useStack(stackId: number, enabled: boolean): StackControls {
  const [view, setView] = useState<StackView>({ state: 'loading' });
  const [ranked, setRanked] = useState<readonly ItemKey[]>([]);
  const held = useRef(false);
  const holdOrder = useCallback(() => {
    held.current = true;
  }, []);

  const show = useCallback((result: StackPicksResult | null) => {
    if (!result) {
      setView({ state: 'gone' });
      return;
    }
    setRanked(result.rows.map((row) => row.matchKey));
    setView((current) => {
      const shown = current.state === 'ready' && held.current ? current.result.rows : null;
      const rows = shown ? keepOrder(shown, result.rows) : result.rows;
      return { state: 'ready', result: { ...result, rows }, receivedAt: Date.now() };
    });
  }, []);

  const fail = useCallback(
    (error: unknown) => setView({ state: 'unreachable', error: String(error) }),
    [],
  );
  const load = useCallback(
    () => sendMessage('getStackPicks', { stackId }).then(show, fail),
    [stackId, show, fail],
  );

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const unsubscribe = onWorkerEvent('stackPicks', (result) => {
      if (!cancelled && result.stackId === stackId) show(result);
    });
    void load();
    sendMessage('markStackOpened', { stackId }).catch(fail);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [stackId, enabled, load, show, fail]);

  const actions = useRowActions<StackPickRow, StackView>(setView, load, fail);
  const edit = useCallback((sent: Promise<unknown>) => sent.then(load, fail), [load, fail]);

  const setMode = useCallback(
    (mode: StackMode) => void edit(sendMessage('setStackMode', { stackId, mode })),
    [stackId, edit],
  );
  const removeRelease = useCallback(
    (itemKey: ItemKey) => void edit(sendMessage('removeStackItem', { stackId, itemKey })),
    [stackId, edit],
  );
  const mute = useCallback(
    (matchKey: ItemKey) => {
      setView((current) =>
        withRows<StackPickRow, StackView>(current, (rows) =>
          rows.filter((row) => row.matchKey !== matchKey),
        ),
      );
      void edit(sendMessage('setStackMuted', { stackId, matchKey, muted: true }));
    },
    [stackId, edit],
  );
  const read = useCallback(() => void edit(sendMessage('readStack', { stackId })), [stackId, edit]);

  const reorder = useCallback(
    () =>
      setView((current) =>
        withRows<StackPickRow, StackView>(current, (rows) => inRankOrder(rows, ranked)),
      ),
    [ranked],
  );
  const outOfOrder = view.state === 'ready' && isOutOfOrder(view.result.rows, ranked);

  return {
    ...actions,
    view,
    setMode,
    removeRelease,
    mute,
    read,
    reorder: outOfOrder ? reorder : null,
    holdOrder,
  };
}
