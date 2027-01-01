// The page's one player: what's playing, shared by every list in every shadow root, so a new
// release replaces the last and the player outlives the tab that started it. PlayerHost holds the
// audio element; lists only send commands here.

import type { FanCardPlay, ItemKey } from '../bandcamp';
import { createBus } from '../shared/bus';
import type { ListActionSource } from '../shared/listActionSource';
import { type PlayQueueAction, playQueue, type PlayQueue } from '../shared/playQueue';
import { soloPlayback } from './soloPlayback';
import type { PreviewPlayer } from './usePreviewPlayer';

export interface PlayItem {
  matchKey: ItemKey;
  url: string;
  artist: string;
  title: string;
  /** A muted line after the name in the docked player. */
  detail?: string;
  /** The crate mate whose buy this is, so their cover shows as playing. */
  fanId?: number;
  /** The card on someone's profile this plays from (decisions §69). */
  card?: FanCardPlay;
}

export interface PlayerSource {
  /** The list playing; it finds itself playing again when it remounts. */
  id: string;
  /** Shown in the docked player, which stays when the list goes. */
  docked: boolean;
  skipIntro: boolean;
  /** A release that ends moves on to the next row. */
  advance: boolean;
  /** The docked player's cart and heart; null for neither. */
  shop: {
    source: ListActionSource;
    hearts: boolean;
    /** What starts with a filled heart. */
    wishlisted?: ReadonlySet<ItemKey>;
    /** Makes the change with the page's own heart; false when it has none for this item. */
    pressHeart?: (itemKey: ItemKey, wishlisted: boolean, anchor: HTMLElement) => boolean;
  } | null;
  /** Nothing of the release could be played. */
  onFailed?: () => void;
}

export interface PlaySession extends PlayerSource {
  items: readonly PlayItem[];
  queue: PlayQueue;
}

const bus = createBus();
let session: PlaySession | null = null;
let engine: PreviewPlayer | null = null;
const heardListeners = new Map<string, (matchKey: ItemKey) => void>();

function set(next: PlaySession | null): void {
  session = next;
  bus.notify();
}

function dispatch(action: PlayQueueAction, items = session?.items): void {
  if (!session || !items) return;
  const queue = playQueue(session.queue, action);
  set(queue.current === null ? null : { ...session, items, queue });
}

export const playerStore = {
  subscribe: bus.subscribe,
  getSession: () => session,
  /** The audio element's state and controls; null until PlayerHost has mounted. */
  getEngine: () => engine,
  setEngine(next: PreviewPlayer): void {
    engine = next;
    bus.notify();
  },
  start(source: PlayerSource, items: readonly PlayItem[], key: ItemKey): void {
    const keys = items.map((item) => item.matchKey);
    if (!keys.includes(key)) return;
    soloPlayback.asked();
    set({ ...source, items, queue: { keys, current: key } });
  },
  dispatch(action: PlayQueueAction): void {
    if (action.type === 'next' || action.type === 'previous') soloPlayback.asked();
    dispatch(action);
  },
  stop: () => set(null),
  /** The playing list changed. A no-op for the same rows, so a list can call it every render. */
  setItems(id: string, items: readonly PlayItem[]): void {
    if (session?.id !== id) return;
    const { items: old } = session;
    if (old.length === items.length && old.every((item, i) => item === items[i])) return;
    dispatch({ type: 'rows', keys: items.map((item) => item.matchKey) }, items);
  },
  onHeard(id: string, listener: (matchKey: ItemKey) => void): () => void {
    heardListeners.set(id, listener);
    return () => heardListeners.delete(id);
  },
  heard(id: string, matchKey: ItemKey): void {
    heardListeners.get(id)?.(matchKey);
  },
};
