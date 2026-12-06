// What the worker answers `getWrappedAudio` with (decisions §44): one stream for one slide.

import type { WrappedRelease } from './wrapped';

export type WrappedAudio =
  | {
      status: 'ready';
      /** The release it came from, for a "now playing" credit. */
      release: WrappedRelease;
      /** The track's key, or `<release url>#<index>` when the page names none. */
      trackKey: string;
      title: string;
      /** Signed and short-lived: ask for it shortly before playing. */
      streamUrl: string;
      /** Seconds; 0 when the page doesn't say. */
      duration: number;
    }
  /** Nothing on the slide streams: the previous slide's track keeps going. */
  | { status: 'none' };
