// What each Wrapped slide plays and from where (decisions §44, "Where the music starts"). Pure.

import type { PreviewTrack } from '../../bandcamp';

/** How long an excerpt should run without hitting the track's end: a slide, paused a while. */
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
 * Where an excerpt starts, in seconds: about 38 % in, moved earlier so `EXCERPT_SECONDS` still
 * fit before the end, and 0 for a track too short or of unknown length.
 */
export function excerptStart(duration: number): number {
  if (!Number.isFinite(duration) || duration <= EXCERPT_SECONDS) return 0;
  return Math.floor(Math.min(duration * START_SHARE, duration - EXCERPT_SECONDS));
}
