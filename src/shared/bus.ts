// A page-local "something changed" signal. `subscribe` fits React's useSyncExternalStore.

export interface Bus {
  notify: () => void;
  /** Returns an unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
}

export function createBus(): Bus {
  const listeners = new Set<() => void>();
  return {
    // A copy, so a listener that unsubscribes or subscribes mid-notify doesn't change this round.
    notify: () => {
      for (const listener of [...listeners]) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
