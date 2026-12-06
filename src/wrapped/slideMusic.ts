// A slide's music for its video (D46): the track's bytes, decoded and mixed offline with the
// same start and fades the story plays.

import type { SlideVideoPlan } from './slideVideo';

const SAMPLE_RATE = 44_100;
const CHANNELS = 2;

/**
 * Bandcamp's stream host sends no CORS headers, so this needs the optional `t4.bcbits.com`
 * permission (D46). The page fetches it itself: an MP3 doesn't fit the message bus.
 */
export async function decodeTrack(streamUrl: string, signal: AbortSignal): Promise<AudioBuffer> {
  const response = await fetch(streamUrl, { signal });
  if (!response.ok) throw new Error(`The track didn't load (HTTP ${response.status})`);
  const bytes = await response.arrayBuffer();
  return new OfflineAudioContext(CHANNELS, 1, SAMPLE_RATE).decodeAudioData(bytes);
}

/** The excerpt the slide plays: from `startS`, faded in and out, exactly the video's length. */
export function mixMusic(track: AudioBuffer, plan: SlideVideoPlan): Promise<AudioBuffer> {
  const seconds = plan.durationMs / 1000;
  const context = new OfflineAudioContext(CHANNELS, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const source = context.createBufferSource();
  source.buffer = track;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, 0);
  gain.gain.linearRampToValueAtTime(1, plan.fadeInMs / 1000);
  gain.gain.setValueAtTime(1, seconds - plan.fadeOutMs / 1000);
  gain.gain.linearRampToValueAtTime(0, seconds);
  source.connect(gain).connect(context.destination);
  source.start(0, plan.startS);
  return context.startRendering();
}
