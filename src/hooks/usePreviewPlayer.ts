import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type FanCardPlay,
  type ItemKey,
  onPagePlayerStart,
  pausePagePlayers,
  type PreviewTrack,
} from '../bandcamp';
import {
  isHeard,
  type Listening,
  listenedTo,
  NOT_LISTENING,
  stoppedListening,
} from '../shared/heard';
import { sendMessage } from '../shared/messages';
import { DEFAULT_SETTINGS, loadSettings } from '../shared/settings';
import { soloPlayback } from './soloPlayback';
import { DEFAULT_TEMPO, playbackRate, type Tempo } from '../shared/tempo';
import { useHeardAfter } from './useHeardAfter';

export type PreviewPlayerView =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'error'; error: string }
  | {
      state: 'ready';
      track: PreviewTrack;
      /** 0-based place of the track in the release, and how many tracks it has. */
      trackIndex: number;
      trackCount: number;
      playing: boolean;
      position: number;
      duration: number;
    };

export interface PreviewPlayer {
  view: PreviewPlayerView;
  toggle: () => void;
  seek: (seconds: number) => void;
  /** Jump to the release's previous or next track. Does nothing past either end. */
  previousTrack: () => void;
  nextTrack: () => void;
}

export interface PreviewPlayerOptions {
  /** The release's last track finished. */
  onEnded?: () => void;
  /** Nothing of the release could be played. */
  onFailed?: () => void;
  /** Played from a card on someone's profile: which track to play (decisions §69). */
  card?: FanCardPlay;
  /** The release's last unheard track passed the heard threshold. The mark is already saved. */
  onHeard?: (matchKey: ItemKey) => void;
  /**
   * A recommendation: starts on the chosen start track and skips intros. Off for music you
   * already own or saved, which plays from the first track's start.
   */
  skipIntro?: boolean;
  /** The track is about to change, or go. Runs before the next one can be heard. */
  onTrackChange?: () => void;
  /** How fast it plays, and whether the key stays (decisions §71). */
  tempo?: Tempo;
}

type Load =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'error'; error: string }
  | {
      state: 'ready';
      tracks: PreviewTrack[];
      matchKey: ItemKey | null;
      trackCount: number | null;
      /** Where each track starts, as a percent of its length (the *Start tracks at* setting). */
      startPercent: number;
    };

/**
 * Plays a release's preview in our own audio element, so it starts on the click that opened it
 * and can be seeked. Starts at the featured track and moves on to the next when one ends. A
 * null `url` is stopped; a new one switches release in the same element. Each track listened to
 * past the heard threshold counts towards the release, heard once all are (decisions §22). Playing pauses Bandcamp's own player,
 * and it starting pauses this one. Playing in another tab pauses it too (decisions §70). Stops and lets go of the stream when the component unmounts.
 */
export function usePreviewPlayer(
  url: string | null,
  {
    onEnded,
    onFailed,
    onHeard,
    onTrackChange,
    card,
    skipIntro = false,
    tempo = DEFAULT_TEMPO,
  }: PreviewPlayerOptions = {},
): PreviewPlayer {
  const [audio] = useState(() => new Audio());
  const [load, setLoad] = useState<Load>({ state: 'idle' });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  // Read from media events, so they mustn't re-subscribe them on every render.
  const callbacks = useRef({ onEnded, onFailed, onHeard, onTrackChange });
  useEffect(() => {
    callbacks.current = { onEnded, onFailed, onHeard, onTrackChange };
  });
  // Of the current track. A release is heard once every track is, maybe over several listens.
  const listening = useRef<Listening>(NOT_LISTENING);
  const hasPlayed = useRef(false);
  const heardAfter = useHeardAfter();
  const trackHeard = useRef(false);
  // Where the current track started, so the half-a-track rule counts only what could be heard.
  const trackStart = useRef(0);
  // A track we start ourselves isn't the user asking for sound.
  const autoplaying = useRef(false);

  useEffect(() => {
    // On by default in browsers, so vinyl behaviour has to be asked for.
    audio.preservesPitch = tempo.keyLock;
    // Loading a track goes back to the default rate, so both are set.
    audio.defaultPlaybackRate = playbackRate(tempo.percent);
    audio.playbackRate = playbackRate(tempo.percent);
  }, [audio, tempo]);

  useEffect(() => {
    // A new release starts from silence, whatever the last one was doing.
    audio.pause();
    if (url === null) {
      setLoad({ state: 'idle' });
      return;
    }
    let cancelled = false;
    const fail = (error: string) => {
      setLoad({ state: 'error', error });
      callbacks.current.onFailed?.();
    };
    hasPlayed.current = false;
    setLoad({ state: 'loading' });
    // Read per release, so a saved change applies from the next preview on.
    const startPercent = skipIntro
      ? loadSettings().then(
          (settings) => settings.previewStartPercent,
          () => DEFAULT_SETTINGS.previewStartPercent,
        )
      : 0;
    Promise.all([
      sendMessage('getPreview', { url, recommendation: skipIntro, card }),
      startPercent,
    ]).then(
      ([{ tracks, startIndex, matchKey, trackCount }, startPercent]) => {
        if (cancelled) return;
        if (tracks.length === 0) {
          fail('No streamable tracks on this release.');
          return;
        }
        setIndex(startIndex);
        setLoad({ state: 'ready', tracks, matchKey, trackCount, startPercent });
      },
      (error: unknown) => !cancelled && fail(`Couldn't load the preview: ${String(error)}`),
    );
    return () => {
      cancelled = true;
    };
  }, [audio, url, skipIntro, card]);

  const tracks = load.state === 'ready' ? load.tracks : null;
  const matchKey = load.state === 'ready' ? load.matchKey : null;
  const releaseTrackCount = load.state === 'ready' ? load.trackCount : null;
  const startPercent = load.state === 'ready' ? load.startPercent : 0;
  const track = tracks?.[index] ?? null;

  useEffect(() => {
    const markIfHeard = (endedTrackSeconds?: number) => {
      if (trackHeard.current || matchKey === null || !tracks) return;
      if (!isHeard(listening.current, heardAfter.current, endedTrackSeconds)) return;
      trackHeard.current = true;
      const trackKey = tracks[index]?.itemKey ?? `#${index}`;
      sendMessage('markTrackHeard', {
        matchKey,
        trackKey,
        trackCount: releaseTrackCount,
        source: 'preview',
      }).then(
        ({ releaseHeard }) => releaseHeard && callbacks.current.onHeard?.(matchKey),
        (error: unknown) => console.warn('crater: could not save a heard mark', error),
      );
    };
    const onTime = () => {
      setPosition(audio.currentTime);
      if (!audio.paused) {
        hasPlayed.current = true;
        listening.current = listenedTo(listening.current, audio.currentTime);
      }
      markIfHeard();
    };
    const onDuration = () => setMediaDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onPlay = () => {
      setPlaying(true);
      // On every play, not just on opening: resuming a preview mustn't talk over Bandcamp either.
      pausePagePlayers();
      if (!autoplaying.current) soloPlayback.asked();
      autoplaying.current = false;
      soloPlayback.started();
    };
    const onPause = () => {
      setPlaying(false);
      listening.current = stoppedListening(listening.current);
    };
    const onSeeking = () => {
      listening.current = stoppedListening(listening.current);
    };
    const onError = () => {
      setFailed(true);
      if (!hasPlayed.current) callbacks.current.onFailed?.();
    };
    const onTrackEnded = () => {
      markIfHeard(
        Number.isFinite(audio.duration) ? audio.duration - trackStart.current : undefined,
      );
      listening.current = stoppedListening(listening.current);
      if (tracks && index + 1 < tracks.length) setIndex(index + 1);
      else callbacks.current.onEnded?.();
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('durationchange', onDuration);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('seeking', onSeeking);
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onTrackEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('durationchange', onDuration);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('seeking', onSeeking);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onTrackEnded);
    };
  }, [audio, tracks, index, matchKey, releaseTrackCount, heardAfter]);

  useEffect(() => {
    callbacks.current.onTrackChange?.();
    if (!track) return;
    listening.current = NOT_LISTENING;
    trackHeard.current = false;
    setFailed(false);
    setMediaDuration(0);
    audio.src = track.streamUrl;
    // Mute until the seek has landed: playing starts decoding at 0:00, which leaks a blip.
    // Muted (not volume) so the listener's volume is never touched. Unmuted on every way out.
    const start = (track.duration * startPercent) / 100;
    trackStart.current = start;
    setPosition(start);
    const unmute = () => {
      audio.muted = false;
      audio.removeEventListener('timeupdate', onSettled);
      audio.removeEventListener('error', unmute);
    };
    const onSettled = () => {
      if (!audio.seeking && audio.currentTime >= start) unmute();
    };
    const begin = () => {
      audio.currentTime = start;
      // The click that opened the preview counts as a user gesture, so this plays with sound,
      // and so does moving on through a list after it. A rejection (autoplay blocked, or a newer
      // src) just leaves it paused for the Play button, as does another tab having taken over.
      if (!soloPlayback.mayPlay()) {
        unmute();
        return;
      }
      autoplaying.current = true;
      audio.play().catch(() => {
        autoplaying.current = false;
        unmute();
      });
    };
    // Pause first so the previous track's buffer can't play on while src changes.
    audio.pause();
    audio.muted = true;
    audio.addEventListener('timeupdate', onSettled);
    audio.addEventListener('error', unmute);
    audio.addEventListener('loadedmetadata', begin, { once: true });
    audio.src = track.streamUrl;
    return () => {
      audio.removeEventListener('loadedmetadata', begin);
      unmute();
    };
  }, [audio, track, startPercent]);

  useEffect(() => onPagePlayerStart(() => audio.pause()), [audio]);
  useEffect(() => soloPlayback.onTakenOver(() => audio.pause()), [audio]);

  useEffect(
    () => () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    },
    [audio],
  );

  const isReady = tracks !== null;
  const toggle = useCallback(() => {
    // While a release loads, the element still holds the last one's track.
    if (!isReady) return;
    if (audio.paused) audio.play().catch(() => undefined);
    else audio.pause();
  }, [audio, isReady]);

  const seek = useCallback(
    (seconds: number) => {
      audio.currentTime = seconds;
      setPosition(seconds);
    },
    [audio],
  );

  const trackCount = tracks?.length ?? 0;
  const skipTo = useCallback(
    (target: number) => {
      if (target < 0 || target >= trackCount) return;
      // Changing src doesn't fire `pause`, so close the listening step here.
      listening.current = stoppedListening(listening.current);
      soloPlayback.asked();
      setIndex(target);
    },
    [trackCount],
  );
  const previousTrack = useCallback(() => skipTo(index - 1), [skipTo, index]);
  const nextTrack = useCallback(() => skipTo(index + 1), [skipTo, index]);

  let view: PreviewPlayerView;
  if (load.state !== 'ready') view = load;
  else if (failed || !track)
    view = { state: 'error', error: "Bandcamp wouldn't stream this track." };
  else {
    view = {
      state: 'ready',
      track,
      trackIndex: index,
      trackCount,
      playing,
      position,
      duration: mediaDuration || track.duration,
    };
  }
  return { view, toggle, seek, previousTrack, nextTrack };
}
