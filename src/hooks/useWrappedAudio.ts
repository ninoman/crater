import { useCallback, useEffect, useRef, useState } from 'react';
import { excerptSeconds, excerptStart } from '../scoring/wrapped/audio';
import { sendMessage } from '../shared/messages';
import type { WrappedRelease, WrappedTrack } from '../shared/wrapped';
import type { WrappedAudio } from '../shared/wrappedAudio';

/** Fade-in, fade-out and crossfade length. */
export const FADE_MS = 800;
/** How long a track fades out before its slide moves on to another track. */
export const END_FADE_MS = 1800;
/** The last step has no next track: its music fades out more slowly, as an ending. */
export const FINAL_FADE_MS = 4000;

export interface WrappedAudioInput {
  /**
   * What each story step plays, in order; an empty list keeps the previous step's track going.
   * Read once per step, so one mounted hook plays one story.
   */
  tracks: readonly WrappedTrack[];
  /** The step on screen. */
  index: number;
  /** False before the Start click and while the story is paused. */
  playing: boolean;
  /**
   * Playing time (ms) into this step by which its track should be silent, when the next step
   * changes track or there is none; null when the step waits for a tap (reduced motion).
   */
  fadeOutBy: number | null;
}

export interface WrappedAudioControls {
  /** On by default; the player shows a toggle for it. */
  muted: boolean;
  toggleMute: () => void;
  /** What's sounding, for a credit line; null before the first track or when none streams. */
  nowPlaying: { title: string; release: WrappedRelease } | null;
}

type Ready = Extract<WrappedAudio, { status: 'ready' }>;

/**
 * Music behind Wrapped (decisions §44): each step's track from about 38 % in, faded in and
 * crossfaded between steps, the next step's stream resolved ahead. A track no slide has played
 * yet is preferred. Streams that are missing or fail leave silence, or the last track, quietly.
 */
export function useWrappedAudio({
  tracks,
  index,
  playing,
  fadeOutBy,
}: WrappedAudioInput): WrappedAudioControls {
  // Two elements, so one fades out while the other fades in. `front` is the one sounding.
  const [players] = useState(() => ({ front: new Audio(), back: new Audio() }));
  const [muted, setMuted] = useState(false);
  const [nowPlaying, setNowPlaying] = useState<WrappedAudioControls['nowPlaying']>(null);
  const current = useRef<string | null>(null);
  const playingRef = useRef(playing);
  const tracksRef = useRef(tracks);
  useEffect(() => {
    tracksRef.current = tracks;
  });
  // Steps resolve one at a time, in the order asked, so each knows the tracks picked before it.
  const resolved = useRef(new Map<number, Promise<WrappedAudio>>());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const used = useRef(new Set<string>());
  const fades = useRef(new Set<number>());
  // What each resolved step plays, so a slide's end knows whether the next one changes track.
  const settled = useRef(new Map<number, WrappedAudio>());
  // Playing time into the current step, and whether its end fade has taken the volume over.
  const elapsed = useRef(0);
  const ending = useRef(false);
  // True from a step change until its track is known; meanwhile a resume must not restart the
  // old track (next unpauses the story in the same render).
  const settling = useRef(false);

  const resolve = useCallback((step: number): Promise<WrappedAudio> => {
    const known = resolved.current.get(step);
    if (known) return known;
    const releases = tracksRef.current[step] ?? [];
    // shortcut: a step resolved long ago keeps its URL, which may have expired by a revisit;
    // re-resolve by age if that shows up.
    const result: Promise<WrappedAudio> =
      releases.length === 0
        ? Promise.resolve({ status: 'none' })
        : queue.current.then(() =>
            sendMessage('getWrappedAudio', { releases, avoid: [...used.current] }).then(
              (audio) => {
                if (audio.status === 'ready') used.current.add(audio.trackKey);
                settled.current.set(step, audio);
                return audio;
              },
              (error: unknown): WrappedAudio => {
                console.warn('crater: no Wrapped audio', error);
                return { status: 'none' };
              },
            ),
          );
    queue.current = result;
    resolved.current.set(step, result);
    return result;
  }, []);

  const fade = useCallback((audio: HTMLAudioElement, to: number, then?: () => void) => {
    const from = audio.volume;
    const started = performance.now();
    const tick = (now: number) => {
      fades.current.delete(frame);
      // A frame's timestamp can predate `started`; volume outside 0–1 throws and kills the fade.
      const progress = Math.min(1, Math.max(0, (now - started) / FADE_MS));
      audio.volume = from + (to - from) * progress;
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
        fades.current.add(frame);
      } else then?.();
    };
    let frame = requestAnimationFrame(tick);
    fades.current.add(frame);
  }, []);

  const stopFades = useCallback(() => {
    for (const frame of fades.current) cancelAnimationFrame(frame);
    fades.current.clear();
  }, []);

  const crossfadeTo = useCallback(
    (audio: Ready, seconds: number) => {
      stopFades();
      const { front: old, back: next } = players;
      players.front = next;
      players.back = old;
      current.current = audio.trackKey;
      setNowPlaying({ title: audio.title, release: audio.release });
      fade(old, 0, () => old.pause());
      next.volume = 0;
      next.src = audio.streamUrl;
      next.addEventListener(
        'loadedmetadata',
        () => {
          next.currentTime = excerptStart(next.duration, seconds);
          if (playingRef.current && players.front === next) {
            next.play().then(
              () => fade(next, 1),
              () => {},
            );
          }
        },
        { once: true },
      );
    },
    [players, fade, stopFades],
  );

  useEffect(() => {
    let stale = false;
    elapsed.current = 0;
    ending.current = false;
    settling.current = true;
    resolve(index).then((audio) => {
      if (stale) return;
      settling.current = false;
      if (audio.status === 'ready' && audio.trackKey !== current.current)
        crossfadeTo(audio, excerptSeconds(tracksRef.current, index));
      else {
        // The same track goes on: start it if it was paused, or bring it back up if it had faded
        // for the last slide's end (e.g. prev from the end card).
        const { front } = players;
        if (playingRef.current && front.src && (front.paused || front.volume < 1)) {
          if (front.paused) front.volume = 0;
          front.play().catch(() => {});
          fade(front, 1);
        }
      }
      if (index + 1 < tracksRef.current.length) void resolve(index + 1);
    });
    return () => {
      stale = true;
    };
  }, [index, resolve, crossfadeTo, players, fade]);

  // The slide's end: over its last stretch the track fades with the clock, so it is near silence
  // when the slide moves on. The clock counts playing time only, so a pause holds the fade where
  // it is. A next step that keeps the track, or isn't resolved yet, leaves it playing.
  useEffect(() => {
    if (!playing || fadeOutBy === null) return;
    const last = index === tracksRef.current.length - 1;
    const fadeMs = last ? FINAL_FADE_MS : END_FADE_MS;
    const changesTrack = () => {
      if (last) return true;
      const next = settled.current.get(index + 1);
      return next?.status === 'ready' && next.trackKey !== current.current;
    };
    let before = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      elapsed.current += Math.max(0, now - before);
      before = now;
      const left = fadeOutBy - elapsed.current;
      if (left <= fadeMs && (ending.current || changesTrack())) {
        if (!ending.current) {
          ending.current = true;
          stopFades();
        }
        const audio = players.front;
        audio.volume = Math.min(1, Math.max(0, left / fadeMs));
        if (left <= 0) {
          if (last) audio.pause();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, fadeOutBy, index, players, stopFades]);

  useEffect(() => {
    playingRef.current = playing;
    stopFades();
    const { front: audio, back } = players;
    back.pause();
    if (!playing) {
      audio.pause();
      return;
    }
    // A step change is settling: its handler starts the right track.
    if (settling.current) return;
    // Before metadata, the crossfade's own listener starts it.
    if (!audio.src || audio.readyState < HTMLMediaElement.HAVE_METADATA) return;
    // Mid end-fade, the clock sets the volume as it resumes.
    if (ending.current) {
      if (audio.volume > 0) audio.play().catch(() => {});
      return;
    }
    audio.volume = 0;
    audio.play().then(
      () => fade(audio, 1),
      () => {},
    );
  }, [playing, players, fade, stopFades]);

  useEffect(() => {
    for (const audio of [players.front, players.back]) audio.muted = muted;
  }, [muted, players]);

  useEffect(
    () => () => {
      stopFades();
      for (const audio of [players.front, players.back]) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
    },
    [players, stopFades],
  );

  const toggleMute = useCallback(() => setMuted((was) => !was), []);
  return { muted, toggleMute, nowPlaying };
}
