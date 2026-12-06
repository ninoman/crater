// The pure parts of saving a slide as a video (D46): its timeline, music envelope and the CSS
// that holds every animation on one frame.

import { END_FADE_MS, FADE_MS, FINAL_FADE_MS } from '../hooks/useWrappedAudio';
import { excerptStart, SLIDE_SECONDS } from '../scoring/wrapped/audio';

export const VIDEO_FPS = 30;
/** The end card's music fades out 20 s in, as in the story (`END_CARD_MUSIC_MS`). */
const END_CARD_MS = 20_000;

export interface SlideVideoPlan {
  durationMs: number;
  frames: number;
  /** Where the track starts, in seconds. */
  startS: number;
  fadeInMs: number;
  fadeOutMs: number;
}

/** A slide is one 15 s Story; the end card runs to its slower ending. */
export function slideVideoPlan(trackSeconds: number, endCard: boolean): SlideVideoPlan {
  const durationMs = endCard ? END_CARD_MS : SLIDE_SECONDS * 1000;
  return {
    durationMs,
    frames: Math.round((durationMs / 1000) * VIDEO_FPS),
    startS: excerptStart(trackSeconds, durationMs / 1000),
    fadeInMs: FADE_MS,
    fadeOutMs: endCard ? FINAL_FADE_MS : END_FADE_MS,
  };
}

/** `0.4s, 120ms` (a computed `animation-delay`) as milliseconds. */
export function parseTimes(list: string): number[] {
  return list.split(',').map((item) => {
    const value = Number.parseFloat(item);
    return item.trim().endsWith('ms') ? value : value * 1000;
  });
}

/** An element (or its `::before`/`::after`) with CSS animations, tagged `data-wr-f="<id>"`. */
export interface AnimatedPart {
  id: number;
  pseudo: '' | '::before' | '::after';
  delaysMs: number[];
}

export const FRAME_ATTR = 'data-wr-f';

/**
 * Holds every animation at `tMs` into the slide: paused, with its delay moved back by `tMs`. An
 * SVG image starts its own clock at 0, so this is the only way to draw a chosen moment.
 */
export function frameCss(parts: readonly AnimatedPart[], tMs: number): string {
  const rules = parts.map(
    ({ id, pseudo, delaysMs }) =>
      `[${FRAME_ATTR}="${id}"]${pseudo}{animation-delay:${delaysMs.map((d) => `${d - tMs}ms`).join(',')}!important;animation-play-state:paused!important}`,
  );
  return `*,*::before,*::after{transition:none!important}\n${rules.join('\n')}`;
}
