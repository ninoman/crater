import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import type { ItemKey } from '../bandcamp';
import type { HideTarget } from '../shared/hide';
import { queuePosition, withHeld } from '../shared/playQueue';
import { type PlayerSource, playerStore } from './playerStore';
import { type ActionableRow, coveredBy, type RowActions } from './rowActions';
import type { PreviewPlayerView } from './usePreviewPlayer';

export interface ListPlayerRow extends ActionableRow {
  url: string;
  artist: string;
  title: string;
}

export interface ListPlayerOptions {
  /** Names the list, so it finds itself playing again when it remounts. */
  id: string;
  actions: Pick<RowActions, 'source'>;
  /** The player is the docked one, which keeps playing when the list goes. */
  docked: boolean;
}

export interface ListPlayer<R extends ListPlayerRow = ListPlayerRow> {
  /** The rows to show: the list's, with the playing one kept in place while it plays. */
  rows: readonly R[];
  /** The row playing, or null while stopped. */
  current: ItemKey | null;
  /** 1-based place of `current`, or null while stopped. */
  position: number | null;
  total: number;
  view: PreviewPlayerView;
  play: (matchKey: ItemKey) => void;
  playAll: () => void;
  stop: () => void;
  next: () => void;
  previous: () => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  /** Within the playing release. */
  previousTrack: () => void;
  nextTrack: () => void;
  /** A hide is about to take rows out: a playing one covered by it goes, rather than stays. */
  hidden: (target: HideTarget) => void;
}

const IDLE: PreviewPlayerView = { state: 'idle' };

/**
 * Plays a list's visible rows through, one release after another, in the page's one player
 * (decisions §22): a cover starts the queue there, each release moves on to the next when it
 * ends, and the player's keys step through it. The playing row stays in place when a reload leaves
 * it out, so the heard mark it just got doesn't skip it under *Hide heard*. `onHeard` hears of each release played past the
 * heard threshold, which the player has already saved, so the row can show it at once.
 */
export function useListPlayer<R extends ListPlayerRow>(
  rows: readonly R[],
  onHeard: (matchKey: ItemKey) => void,
  { id, actions, docked }: ListPlayerOptions,
): ListPlayer<R> {
  const session = useSyncExternalStore(playerStore.subscribe, () => {
    const playing = playerStore.getSession();
    return playing?.id === id ? playing : null;
  });
  const engine = useSyncExternalStore(playerStore.subscribe, () =>
    playerStore.getSession()?.id === id ? playerStore.getEngine() : null,
  );
  const current = session?.queue.current ?? null;
  // A hidden row is let go rather than held.
  const released = useRef<ItemKey | null>(null);
  const index = session?.items.findIndex((item) => item.matchKey === current) ?? -1;
  // Only this list starts sessions under its id, so their items are its rows.
  const row = session?.items[index] as R | undefined;
  const shown = withHeld(
    rows,
    current,
    row && current !== released.current ? { row, index } : null,
  );
  useEffect(() => playerStore.setItems(id, shown));

  const heardRef = useRef(onHeard);
  useEffect(() => {
    heardRef.current = onHeard;
  });
  useEffect(() => playerStore.onHeard(id, (matchKey) => heardRef.current(matchKey)), [id]);
  // An inline player lives under its row, so it can't outlive the list.
  useEffect(() => {
    if (docked) return;
    return () => {
      if (playerStore.getSession()?.id === id) playerStore.stop();
    };
  }, [id, docked]);

  const source: PlayerSource = {
    id,
    docked,
    // Every list player plays recommendations, never music you already have.
    skipIntro: true,
    advance: true,
    shop: { source: actions.source, hearts: true },
  };
  const play = (matchKey: ItemKey) => {
    released.current = null;
    playerStore.start(source, shown, matchKey);
  };
  const playAll = () => {
    const [first] = shown;
    if (first) play(first.matchKey);
  };
  const hidden = useCallback(
    (target: HideTarget) => {
      const playing = playerStore.getSession();
      if (playing?.id !== id) return;
      const row = playing.items.find((item) => item.matchKey === playing.queue.current);
      if (row && coveredBy(target, row as R)) released.current = row.matchKey;
    },
    [id],
  );

  return {
    rows: shown,
    current,
    position: session ? queuePosition(session.queue) : null,
    total: shown.length,
    view: engine?.view ?? IDLE,
    play,
    playAll,
    stop: () => session && playerStore.stop(),
    next: () => session && playerStore.dispatch({ type: 'next' }),
    previous: () => session && playerStore.dispatch({ type: 'previous' }),
    toggle: () => engine?.toggle(),
    seek: (seconds) => engine?.seek(seconds),
    previousTrack: () => engine?.previousTrack(),
    nextTrack: () => engine?.nextTrack(),
    hidden,
  };
}
