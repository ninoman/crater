import { useSyncExternalStore } from 'react';
import { createBus } from '../shared/bus';

/**
 * State by key shared by every component on the page, so a row's button and the docked player's
 * (another React root) agree. Forgotten once nothing shows it.
 */
export function createSharedMap<K, V>() {
  const bus = createBus();
  let users = 0;
  let map: ReadonlyMap<K, V> = new Map();
  const set = (key: K, value: V) => {
    map = new Map(map).set(key, value);
    bus.notify();
  };
  const subscribe = (listener: () => void) => {
    users += 1;
    const unsubscribe = bus.subscribe(listener);
    return () => {
      unsubscribe();
      users -= 1;
      if (users === 0) map = new Map();
    };
  };
  return function useSharedMap() {
    const current = useSyncExternalStore(subscribe, () => map);
    return [current, set] as const;
  };
}
