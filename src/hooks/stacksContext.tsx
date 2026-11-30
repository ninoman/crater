import { createContext, useCallback, useContext } from 'react';
import type { ItemKey } from '../bandcamp';
import { sendMessage } from '../shared/messages';
import type { Stacks } from './useStacks';

/** Your stacks, listed once per mounted UI and shared by its rows' menus (decisions §36). */
const StacksContext = createContext<Stacks | null>(null);
export const StacksProvider = StacksContext.Provider;

/** What a row menu needs for *Add to stack* and *Not for this stack*. */
export interface RowStackMenu {
  stacks: Stacks;
  mute: (matchKey: ItemKey) => void;
}

/** The row menu's stacks, muting in the active stack. Null outside a StacksProvider. */
export function useRowStackMenu(): RowStackMenu | null {
  const stacks = useContext(StacksContext);
  const activeId = stacks?.activeId ?? null;
  const mute = useCallback(
    (matchKey: ItemKey) => {
      if (activeId === null) return;
      sendMessage('setStackMuted', { stackId: activeId, matchKey, muted: true }).catch(
        (error: unknown) => console.warn('crater: could not mute in the stack', error),
      );
    },
    [activeId],
  );
  return stacks && { stacks, mute };
}
