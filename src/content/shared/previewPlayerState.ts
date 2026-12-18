import type { PreviewPlayerView } from '../../hooks/usePreviewPlayer';
import type { AudioPlayerState } from '../../ui';

/** The player's view as AudioPlayer draws it. Idle shows as loading: it's about to start. */
export function previewPlayerState(view: PreviewPlayerView): AudioPlayerState {
  switch (view.state) {
    case 'idle':
    case 'loading':
      return { kind: 'loading' };
    case 'error':
      return { kind: 'error', message: view.error };
    case 'ready':
      return {
        kind: 'ready',
        title: view.track.title,
        titleHref: view.track.url,
        trackIndex: view.trackIndex,
        trackCount: view.trackCount,
        playing: view.playing,
        position: view.position,
        duration: view.duration,
      };
  }
}
