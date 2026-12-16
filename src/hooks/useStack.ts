import { useCallback, useEffect, useRef, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import { onWorkerEvent, sendMessage } from '../shared/messages';
import { onStacksEdited } from './stackChanges';
import { cachePicks, readCachedPicks } from './stackCache';
import type { StackMode, StackPickRow, StackPicksResult } from '../shared/stacks';
import { inRankOrder, isOutOfOrder, keepHeard, keepOrder } from './keptOrder';
import { type RowActions, useRowActions, withRows } from './rowActions';

export type StackView =
  | { state: 'loading' }
  /** The stack, or its tag, is gone. */
  | { state: 'gone' }
  | { state: 'ready'; result: StackPicksResult }
  | { state: 'error'; error: string };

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
 * As in Also bought, pushes re-sort the rows until a row plays or the list scrolls. Pushes are
 * scored with heard releases in, so while `hideHeard` is on each one is asked for again.
 */
export function useStack(stackId: number, enabled: boolean, hideHeard: boolean): StackControls {
  const [view, setView] = useState<StackView>({ state: 'loading' });
  const [ranked, setRanked] = useState<readonly ItemKey[]>([]);
  const held = useRef(false);
  const holdOrder = useCallback(() => {
    held.current = true;
  }, []);

  // The rows on screen are a *Hide heard* answer, so heard ones among them were marked since. Not
  // so for cached picks, or right after the switch goes on.
  const heardHidden = useRef(false);
  const show = useCallback(
    (result: StackPicksResult | null) => {
      const keep = hideHeard && heardHidden.current;
      heardHidden.current = hideHeard;
      if (!result) {
        setView({ state: 'gone' });
        return;
      }
      setRanked(result.rows.map((row) => row.matchKey));
      cachePicks(result);
      setView((current) => {
        if (current.state !== 'ready') return { state: 'ready', result };
        const shown = current.result.rows;
        const next = keep ? keepHeard(shown, result.rows) : result.rows;
        const rows = held.current ? keepOrder(shown, next) : next;
        return { state: 'ready', result: { ...result, rows } };
      });
    },
    [hideHeard],
  );

  const fail = useCallback(
    (error: unknown) => setView({ state: 'error', error: String(error) }),
    [],
  );
  const load = useCallback(
    () => sendMessage('getStackPicks', { stackId, hideHeard }).then(show, fail),
    [stackId, hideHeard, show, fail],
  );

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const unsubscribe = onWorkerEvent('stackPicks', (result) => {
      if (cancelled || result.stackId !== stackId) return;
      if (hideHeard) void load();
      else show(result);
    });
    const offEdits = onStacksEdited(() => void load());
    // Scoring takes seconds, so the last picks show until fresh ones land.
    readCachedPicks(stackId).then(
      (cached) => {
        if (!cached || cancelled) return;
        setRanked(cached.rows.map((row) => row.matchKey));
        setView((current) =>
          current.state === 'loading' ? { state: 'ready', result: cached } : current,
        );
      },
      () => undefined,
    );
    void load();
    sendMessage('markStackOpened', { stackId }).catch(fail);
    return () => {
      cancelled = true;
      unsubscribe();
      offEdits();
    };
  }, [stackId, enabled, hideHeard, load, show, fail]);

  const actions = useRowActions<StackPickRow, StackView>('stack', setView, load, fail);
  const edit = useCallback((sent: Promise<unknown>) => sent.then(load, fail), [load, fail]);

  const setMode = useCallback(
    (mode: StackMode) => {
      // Re-scoring takes seconds: show loading at once rather than the old mode's rows.
      setView({ state: 'loading' });
      void edit(sendMessage('setStackMode', { stackId, mode }));
    },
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
