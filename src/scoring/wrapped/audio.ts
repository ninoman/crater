// What each Wrapped slide plays and from where (decisions §44, "Where the music starts"). Pure.

import type { PreviewTrack } from '../../bandcamp';

/** How long a slide stays (decisions §44); `--wr-slide-duration` in the Wrapped tokens matches. */
export const SLIDE_SECONDS = 15;
/** Room past the last slide of a run, for a pause or a slow read. */
const SLACK_SECONDS = 15;
/** The least an excerpt should run without hitting the track's end. */
export const EXCERPT_SECONDS = 30;
/** Past most intros, before most outros. */
export const START_SHARE = 0.38;
/** Shorter tracks are skips, interludes or sketches; a release's longer tracks come first. */
export const MIN_TRACK_SECONDS = 60;

/** A track's stable key, so a story can avoid playing it twice. */
export function trackKey(track: Pick<PreviewTrack, 'itemKey'>, releaseUrl: string, index: number) {
  return track.itemKey ?? `${releaseUrl}#${index}`;
}

/**
 * The track to play from a release: the preview's own pick (`startIndex`, the one fans bought
 * most), else the next one after it, skipping tracks under a minute and any in `used`. Null when
 * every track was used; a too-short track only when there's nothing longer.
 */
export function pickWrappedTrack(
  tracks: readonly Pick<PreviewTrack, 'itemKey' | 'duration'>[],
  startIndex: number,
  releaseUrl: string,
  used: ReadonlySet<string>,
): number | null {
  const order = tracks.map((_, step) => (startIndex + step) % tracks.length);
  const fresh = order.filter((index) => {
    const track = tracks[index];
    return track !== undefined && !used.has(trackKey(track, releaseUrl, index));
  });
  // An unknown length (0) might be long, so it isn't skipped.
  const long = fresh.find((index) => {
    const seconds = tracks[index]?.duration ?? 0;
    return seconds === 0 || seconds >= MIN_TRACK_SECONDS;
  });
  return long ?? fresh[0] ?? null;
}

/**
 * How long step `index`'s track must last: its slide plus the steps right after it that bring no
 * track of their own and so keep it playing, with some slack.
 * shortcut: a later slide whose releases turn out not to stream also keeps the track going, but
 * that's only known when it resolves; the slack covers one such slide.
 */
export function excerptSeconds(tracks: readonly (readonly unknown[])[], index: number): number {
  let run = 1;
  while (tracks[index + run]?.length === 0) run++;
  return Math.max(EXCERPT_SECONDS, run * SLIDE_SECONDS + SLACK_SECONDS);
}

/**
 * Where an excerpt starts, in seconds: about 38 % in, moved earlier so `seconds` still fit before
 * the end, and 0 for a track too short or of unknown length.
 */
export function excerptStart(duration: number, seconds = EXCERPT_SECONDS): number {
  if (!Number.isFinite(duration) || duration <= seconds) return 0;
  return Math.floor(Math.min(duration * START_SHARE, duration - seconds));
}
