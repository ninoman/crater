// A track's BPM in our players (decisions §72). Pure.

import { playbackRate } from './tempo';

/** What analysing a track found. Null: no clear beat. */
export type Bpm = number | null;

/** Whether every track played has its BPM detected, in chrome.storage.local. Off at first. */
export const AUTO_BPM_KEY = 'autoBpm';

/** A page of our own that asks for the stream host, where the player's button can't. */
export const STREAM_ACCESS_PAGE = 'src/streamAccess/index.html';

/**
 * - `allowed`: we may read streams.
 * - `refused`: the user said no.
 * - `elsewhere`: this browser won't ask from a page's button, so our own page asks in a new tab.
 */
export type StreamAccessAnswer = 'allowed' | 'refused' | 'elsewhere';

/** Part of a track's MP3 as base64, which messages can carry. */
export type TrackAudio = { state: 'ready'; mp3: string } | { state: 'no-access' };

/** As heard at this tempo. Decimals only show once the tempo makes them matter. */
export function formatBpm(bpm: number, percent: number): string {
  return percent === 0 ? String(Math.round(bpm)) : (bpm * playbackRate(percent)).toFixed(1);
}
