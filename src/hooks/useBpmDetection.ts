import { useEffect } from 'react';
import type { PreviewPlayerView } from './usePreviewPlayer';
import { bpmStore } from './bpmStore';

/** So skipping through tracks downloads nothing. */
const SETTLE_MS = 1500;

/** Keeps the BPM on the player's track, detecting it once it has played a moment if that's on. */
export function useBpmDetection(view: PreviewPlayerView): void {
  const track = view.state === 'ready' ? view.track : null;
  const playing = view.state === 'ready' && view.playing;
  useEffect(() => bpmStore.setTrack(track), [track]);
  useEffect(() => {
    if (!track || !playing) return;
    const settled = setTimeout(() => void bpmStore.detectIfOn(), SETTLE_MS);
    return () => clearTimeout(settled);
  }, [track, playing]);
}
