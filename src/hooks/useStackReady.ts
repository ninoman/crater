import { useCallback, useEffect, useState } from 'react';
import { sendMessage } from '../shared/messages';
import { stackReadyChange } from './stackReadyRule';
import { useSharedValue } from './useSharedValue';
import type { Stacks } from './useStacks';

const WATCHED_KEY = 'stacksReading';
const NONE: number[] = [];
const isIds = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((id) => typeof id === 'number');

export interface StackReady {
  stackId: number;
  name: string;
  picks: number;
}

/**
 * A stack that finished reading since it was seen reading, for the collapsed sidebar's callout.
 * `showing`: the stack on screen in an open Stack tab, which needs no callout.
 */
export function useStackReady(
  stacks: Stacks,
  showing: number | null,
): { ready: StackReady | null; done: (stackId: number) => void } {
  const [watched, setWatched] = useSharedValue<number[]>(WATCHED_KEY, NONE, isIds);
  const [ready, setReady] = useState<StackReady | null>(null);
  const listed = stacks.view.state === 'ready' ? stacks.view.stacks : null;

  const done = useCallback(
    (stackId: number) => {
      setReady(null);
      setWatched(watched.filter((id) => id !== stackId));
    },
    [watched, setWatched],
  );

  useEffect(() => {
    if (!listed) return;
    const change = stackReadyChange(watched, listed);
    // Seen ready in the open tab, or with nothing to show: no callout, stop watching it.
    const found = change.ready?.id === showing ? null : change.ready;
    const next = change.watched.filter((id) => id !== showing || id === found?.id);
    if (next.join() !== watched.join()) setWatched(next);
    if (!found) return;
    let cancelled = false;
    sendMessage('getStackPicks', { stackId: found.id, hideHeard: false }).then(
      (result) => {
        if (cancelled) return;
        if (result && result.rows.length > 0) {
          setReady({ stackId: found.id, name: result.name, picks: result.rows.length });
        } else setWatched(next.filter((id) => id !== found.id));
      },
      () => undefined, // no callout this time
    );
    return () => {
      cancelled = true;
    };
  }, [listed, watched, setWatched, showing]);

  return { ready, done };
}
