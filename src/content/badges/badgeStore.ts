// The badges placed so far, for the one React root that renders them all (decisions §15).

import type { BadgeText } from './badgeText';
import { createBus } from '../../shared/bus';

export interface PlacedBadge {
  id: number;
  /** Inside the badge's own shadow root. */
  container: HTMLElement;
  text: BadgeText;
}

export interface BadgeStore {
  add(container: HTMLElement, text: BadgeText): void;
  subscribe(listener: () => void): () => void;
  getSnapshot(): readonly PlacedBadge[];
}

export function createBadgeStore(): BadgeStore {
  let badges: readonly PlacedBadge[] = [];
  let nextId = 0;
  const changed = createBus();
  return {
    add(container, text) {
      badges = [...badges, { id: nextId++, container, text }];
      changed.notify();
    },
    subscribe: changed.subscribe,
    getSnapshot: () => badges,
  };
}
