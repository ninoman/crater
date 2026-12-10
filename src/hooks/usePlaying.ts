import { useSyncExternalStore } from 'react';
import { type PlayItem, playerStore } from './playerStore';

/** The release `id`'s list is playing, or null while it isn't. */
export function usePlaying(id: string): PlayItem | null {
  return useSyncExternalStore(playerStore.subscribe, () => {
    const session = playerStore.getSession();
    if (session?.id !== id) return null;
    return session.items.find((item) => item.matchKey === session.queue.current) ?? null;
  });
}
