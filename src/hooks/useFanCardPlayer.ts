import { useEffect } from 'react';
import {
  onFanCardPlay,
  onPagePlayerStart,
  pausePagePlayers,
  playOnBandcamp,
  readFanCardPlay,
  showCardPlaying,
  wishlistedCardKeys,
} from '../bandcamp';
import { pressFanCardHeart } from './fanCardHeart';
import { playerStore } from './playerStore';
import { soloPlayback } from './soloPlayback';

/**
 * Plays the item cards of someone's collection and wishlist in the page's docked player instead
 * of Bandcamp's (decisions §69). One release at a time, as in your own collection. A release we
 * can't play goes to Bandcamp's player, so a play button always does something.
 */
export function useFanCardPlayer(doc: Document): void {
  useEffect(() => {
    let playing: Element | null = null;
    // A card we couldn't play, and the same one once Bandcamp's player took it on.
    let failed: Element | null = null;
    let onBandcamp: Element | null = null;

    const showPlaying = () => {
      if (!playing) return;
      const view = playerStore.getSession() ? playerStore.getEngine()?.view : undefined;
      showCardPlaying(playing, view?.state === 'ready' && view.playing);
    };

    const take = (card: Element): boolean => {
      // Its next clicks pause and resume Bandcamp's player.
      if (card === onBandcamp) return false;
      const read = readFanCardPlay(card);
      if (!read) return false;
      const { item, play, owned } = read;
      const engine = playerStore.getEngine();
      // After an error a click starts over, with fresh stream URLs.
      if (card === playing && playerStore.getSession() && engine?.view.state !== 'error') {
        engine?.toggle();
        return true;
      }
      if (playing) showCardPlaying(playing, false);
      // Bandcamp's may be playing a card we couldn't; don't leave it on while ours loads.
      pausePagePlayers(doc);
      playing = card;
      failed = null;
      onBandcamp = null;
      const { itemKey: matchKey, url, artist, title } = item;
      playerStore.start(
        {
          id: 'fan-page',
          docked: true,
          skipIntro: false,
          advance: false,
          // Nothing to do with what you own.
          shop: owned
            ? null
            : {
                source: 'fan-page',
                hearts: true,
                wishlisted: wishlistedCardKeys(doc),
                pressHeart: pressFanCardHeart,
              },
          onFailed: () => {
            // Bandcamp marks the card itself from here.
            playing = null;
            failed = card;
            if (soloPlayback.mayPlay()) playOnBandcamp(card);
          },
        },
        [{ matchKey, url, artist, title, card: play }],
        matchKey,
      );
      return true;
    };

    const unsubscribe = playerStore.subscribe(showPlaying);
    const release = onFanCardPlay(doc, take);
    const unwatch = onPagePlayerStart(() => {
      onBandcamp = failed;
    }, doc);
    return () => {
      release();
      unwatch();
      unsubscribe();
    };
  }, [doc]);
}
