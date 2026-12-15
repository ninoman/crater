import { useEffect, useRef, useSyncExternalStore } from 'react';
import { isAlbumKey, onPagePlayerStart } from '../../bandcamp';
import { useCartKeys } from '../../hooks/useCartKeys';
import { useCartLines } from '../../hooks/useCartLines';
import { type PlayItem, type PlaySession, playerStore } from '../../hooks/playerStore';
import { usePlayerKeys } from '../../hooks/usePlayerKeys';
import { type PreviewPlayer, usePreviewPlayer } from '../../hooks/usePreviewPlayer';
import { useWishlistHearts } from '../../hooks/useWishlistHearts';
import { AudioPlayer, NowPlaying } from '../../ui';
import { PlayerActions } from '../shared/PlayerActions';
import { previewPlayerState } from '../shared/previewPlayerState';
import { HeartTagPrompt } from '../shared/TagPrompt';

/** The page's one audio element, and the docked player over it. */
export function PlayerHost() {
  const session = useSyncExternalStore(playerStore.subscribe, playerStore.getSession);
  const current = session?.queue.current ?? null;
  const item = session?.items.find((candidate) => candidate.matchKey === current);
  const player = usePreviewPlayer(item?.url ?? null, {
    skipIntro: session?.skipIntro,
    onEnded: () => session?.advance && playerStore.dispatch({ type: 'ended' }),
    onHeard: () => {
      if (session && current !== null) playerStore.heard(session.id, current);
    },
  });
  useEffect(() => playerStore.setEngine(player));
  usePlayerKeys(session !== null, {
    toggle: player.toggle,
    next: () => playerStore.dispatch({ type: 'next' }),
    previous: () => playerStore.dispatch({ type: 'previous' }),
    stop: playerStore.stop,
  });
  // Bandcamp's own player takes the same corner of the screen: ours goes, rather than sit over it.
  const docked = session?.docked ?? false;
  useEffect(() => (docked ? onPagePlayerStart(playerStore.stop) : undefined), [docked]);

  if (!session?.docked || !item) return null;
  return <DockedPlayer session={session} item={item} player={player} />;
}

function DockedPlayer({
  session,
  item,
  player,
}: {
  session: PlaySession;
  item: PlayItem;
  player: PreviewPlayer;
}) {
  const { shop } = session;
  const source = shop?.source ?? 'profile-list';
  const hearts = useWishlistHearts(source, shop?.wishlisted ? new Set([item.matchKey]) : undefined);
  const cart = useCartLines(source, useCartKeys());
  const ref = useRef<HTMLDivElement>(null);
  // The lists' own docks (a bulk bar) sit above this one. A custom property reaches every shadow root.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const page = document.documentElement.style;
    const observer = new ResizeObserver(() =>
      page.setProperty('--dh-player-height', `${element.offsetHeight}px`),
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      page.removeProperty('--dh-player-height');
    };
  }, []);
  const name = `${item.artist} – ${item.title}`;
  return (
    <div className="dh-player-dock" ref={ref}>
      <NowPlaying name={name} href={item.url} detail={item.detail} onStop={playerStore.stop}>
        <AudioPlayer
          state={previewPlayerState(player.view)}
          label={name}
          album={isAlbumKey(item.matchKey)}
          onToggle={player.toggle}
          onSeek={player.seek}
          onPreviousTrack={player.previousTrack}
          onNextTrack={player.nextTrack}
          actions={
            shop && (
              <PlayerActions
                view={player.view}
                release={item}
                hearts={shop.hearts ? hearts : undefined}
                cart={cart}
                forRelease
              />
            )
          }
        />
      </NowPlaying>
      {hearts.prompt && <HeartTagPrompt prompt={hearts.prompt} close={hearts.closePrompt} />}
    </div>
  );
}
