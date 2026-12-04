import { useEffect } from 'react';
import type { ReleasePreview } from '../bandcamp';
import {
  isHeard,
  type Listening,
  listenedTo,
  NOT_LISTENING,
  stoppedListening,
} from '../shared/heard';
import { sendMessage } from '../shared/messages';
import { useHeardAfter } from './useHeardAfter';

/** A stream URL's path names the track; its query is a token that changes. */
function streamPath(url: string): string | null {
  try {
    return new URL(url).pathname;
  } catch {
    return null;
  }
}

/**
 * Records each track of the page's release that Bandcamp's own player plays past the threshold;
 * the release is heard once all are (decisions §22). Media events don't bubble, so they're caught
 * on the way down, on `document`. Our own players never reach it: the preview's audio element
 * isn't in the page, and events inside our shadow roots aren't composed.
 */
export function useBandcampPlays(
  { matchKey, tracks, trackCount }: ReleasePreview,
  root: Document = document,
): void {
  const heardAfter = useHeardAfter();
  useEffect(() => {
    if (matchKey === null) return;
    const trackKeys = new Map(
      tracks.map((track, index) => [streamPath(track.streamUrl), track.itemKey ?? `#${index}`]),
    );
    let src = '';
    let listening: Listening = NOT_LISTENING;
    let marked = false;

    const audioOf = (event: Event) =>
      event.target instanceof HTMLMediaElement ? event.target : null;
    // A new track starts its own count.
    const follow = (audio: HTMLMediaElement) => {
      if (audio.currentSrc === src) return;
      src = audio.currentSrc;
      listening = NOT_LISTENING;
      marked = false;
    };
    const markIfHeard = (audio: HTMLMediaElement, endedTrackSeconds?: number) => {
      if (marked || !isHeard(listening, heardAfter.current, endedTrackSeconds)) return;
      marked = true;
      // A track we can't place isn't counted: guessing could mark a release heard too soon.
      const trackKey = trackKeys.get(streamPath(audio.currentSrc));
      if (trackKey === undefined) return;
      sendMessage('markTrackHeard', { matchKey, trackKey, trackCount, source: 'bandcamp' }).catch(
        (error: unknown) => console.warn('crater: could not save a heard mark', error),
      );
    };
    const onTime = (event: Event) => {
      const audio = audioOf(event);
      if (!audio || audio.paused) return;
      follow(audio);
      listening = listenedTo(listening, audio.currentTime);
      markIfHeard(audio);
    };
    // Pausing, seeking and a new track all start a fresh step.
    const onBreak = (event: Event) => {
      if (audioOf(event)) listening = stoppedListening(listening);
    };
    const onEnded = (event: Event) => {
      const audio = audioOf(event);
      if (!audio) return;
      follow(audio);
      markIfHeard(audio, Number.isFinite(audio.duration) ? audio.duration : undefined);
      listening = stoppedListening(listening);
    };

    const breaks = ['pause', 'seeking', 'emptied'] as const;
    root.addEventListener('timeupdate', onTime, true);
    for (const type of breaks) root.addEventListener(type, onBreak, true);
    root.addEventListener('ended', onEnded, true);
    return () => {
      root.removeEventListener('timeupdate', onTime, true);
      for (const type of breaks) root.removeEventListener(type, onBreak, true);
      root.removeEventListener('ended', onEnded, true);
    };
  }, [matchKey, tracks, trackCount, root, heardAfter]);
}
