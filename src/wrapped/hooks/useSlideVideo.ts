import { type ReactNode, useCallback, useRef, useState } from 'react';
import { renderSlideVideo } from '../renderSlideVideo';
import { slideImageName } from '../slideImage';
import { decodeTrack, mixMusic } from '../slideMusic';
import { slideVideoPlan } from '../slideVideo';
import { reportWrappedError } from '../../hooks/reportWrappedError';
import { saveFile } from '../../hooks/saveFile';
import { useArtPermission } from '../../hooks/useArtPermission';
import { usePermission } from '../../hooks/usePermission';
import type { ReadyAudio } from './useWrappedAudio';

/** Bandcamp's stream host, to bake a slide's music into its video (D46). */
export const WRAPPED_AUDIO: chrome.permissions.Permissions = {
  origins: ['https://t4.bcbits.com/*'],
};

export type SlideVideoStatus =
  | { state: 'idle' }
  | { state: 'preparing' }
  | { state: 'rendering'; frame: number; frames: number }
  /** Declined: the maintainer chose to stop rather than save a silent video (D46). */
  | { state: 'no-sound' }
  | { state: 'error'; error: string };

export interface SlideVideoRequest {
  slide: ReactNode;
  name: string;
  /** The track sounding on this slide; null when nothing streams. */
  music: ReadyAudio | null;
  /** Drawn over every frame: the story's now-playing line. */
  overlay: ReactNode;
  endCard: boolean;
}

/** Saves one Wrapped slide as an MP4 with its music (D46). Call `save` from a click: it may ask for permissions. */
export function useSlideVideo(year: number) {
  const audioAccess = usePermission(WRAPPED_AUDIO);
  const { askOnce } = useArtPermission();
  const [status, setStatus] = useState<SlideVideoStatus>({ state: 'idle' });
  const running = useRef<AbortController | null>(null);

  const save = useCallback(
    async ({ slide, name, music, overlay, endCard }: SlideVideoRequest) => {
      if (running.current) return;
      if (!music) {
        setStatus({ state: 'error', error: 'this slide has no music to put in it' });
        return;
      }
      const controller = new AbortController();
      running.current = controller;
      try {
        // Both asks need the click's user gesture, so they come before any slow work.
        if (!(await audioAccess.request())) {
          setStatus({ state: 'no-sound' });
          return;
        }
        const withArt = await askOnce();
        setStatus({ state: 'preparing' });
        const track = await decodeTrack(music.streamUrl, controller.signal);
        const plan = slideVideoPlan(track.duration, endCard);
        const video = await renderSlideVideo(slide, {
          plan,
          music: await mixMusic(track, plan),
          overlay,
          withArt,
          signal: controller.signal,
          onFrame: (frame) => setStatus({ state: 'rendering', frame, frames: plan.frames }),
        });
        saveFile(slideImageName(year, name, 'mp4'), video);
        setStatus({ state: 'idle' });
      } catch (error) {
        if (!controller.signal.aborted) reportWrappedError('wrapped-save-video', error);
        setStatus(
          controller.signal.aborted
            ? { state: 'idle' }
            : { state: 'error', error: error instanceof Error ? error.message : String(error) },
        );
      } finally {
        running.current = null;
      }
    },
    [askOnce, audioAccess.request, year],
  );

  const cancel = useCallback(() => running.current?.abort(), []);
  const dismiss = useCallback(() => setStatus({ state: 'idle' }), []);

  return { status, save, cancel, dismiss };
}
