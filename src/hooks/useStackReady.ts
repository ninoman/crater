import { useCallback, useEffect, useState } from 'react';
import { sendMessage } from '../shared/messages';
import { STACKS_ARMED_KEY } from '../shared/stacks';
import { stackReadyChange } from './stackReadyRule';
import { useSharedValue } from './useSharedValue';
import type { Stacks } from './useStacks';

const AWAITED_KEY = 'stacksAwaited';
const NONE: number[] = [];
const isIds = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((id) => typeof id === 'number');

export interface StackReady {
  stackId: number;
  name: string;
  picks: number;
}

/**
 * A stack that finished a read you started, for the collapsed sidebar's callout.
 * `showing`: the stack on screen in an open Stack tab, which needs no callout.
 */
export function useStackReady(
  stacks: Stacks,
  showing: number | null,
): { ready: StackReady | null; done: () => void } {
  const [armed, setArmed] = useSharedValue<number[]>(STACKS_ARMED_KEY, NONE, isIds);
  const [awaited, setAwaited] = useSharedValue<number[]>(AWAITED_KEY, NONE, isIds);
  const [ready, setReady] = useState<StackReady | null>(null);
  const listed = stacks.view.state === 'ready' ? stacks.view.stacks : null;
  const done = useCallback(() => setReady(null), []);

  useEffect(() => {
    if (!listed) return;
    const change = stackReadyChange({ armed, awaited }, listed, showing);
    if (change.armed.join() !== armed.join()) setArmed(change.armed);
    if (change.awaited.join() !== awaited.join()) setAwaited(change.awaited);
    const found = change.ready;
    // One callout at a time: the next finished stack waits for this one to be answered.
    if (!found || ready) return;
    let cancelled = false;
    sendMessage('getStackPicks', { stackId: found.id, hideHeard: false }).then(
      (result) => {
        if (cancelled) return;
        // Dropped as it shows (or has nothing to show), so a read calls out once.
        setAwaited(change.awaited.filter((id) => id !== found.id));
        if (result && result.rows.length > 0) {
          setReady({ stackId: found.id, name: result.name, picks: result.rows.length });
        }
      },
      () => undefined, // no callout this time
    );
    return () => {
      cancelled = true;
    };
  }, [listed, armed, awaited, setArmed, setAwaited, showing, ready]);

  return { ready, done };
}
