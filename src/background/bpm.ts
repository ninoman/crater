// Reads track streams for the player's BPM (decisions §72). The page does the analysis, since a
// worker has no Web Audio.

import { streamPartRequest } from '../bandcamp';
import { type CraterDb, saveTrackBpm, trackBpm } from '../db';
import { BANDCAMP_MATCHES, STREAM_ACCESS } from '../shared/bandcampHosts';
import {
  AUTO_BPM_KEY,
  STREAM_ACCESS_PAGE,
  type StreamAccessAnswer,
  type TrackAudio,
} from '../shared/bpm';
import { broadcastToTabs, type MessageHandlers, type MessageMap } from '../shared/messages';

const TIMEOUT_MS = 30_000;

/** One read per tab: its next track cancels the last. */
const reads = new Map<number, AbortController>();

function stopRead(tabId: number): void {
  reads.get(tabId)?.abort();
  reads.delete(tabId);
}

async function readTrackAudio(
  { streamUrl, duration, part }: MessageMap['getTrackAudio']['request'],
  tabId: number,
): Promise<TrackAudio> {
  stopRead(tabId);
  const read = new AbortController();
  reads.set(tabId, read);
  try {
    if (!(await chrome.permissions.contains(STREAM_ACCESS))) return { state: 'no-access' };
    const { url, init } = streamPartRequest(streamUrl, duration, part);
    const signal = AbortSignal.any([read.signal, AbortSignal.timeout(TIMEOUT_MS)]);
    const response = await fetch(url, { ...init, signal });
    if (!response.ok) throw new Error(`HTTP ${response.status} for a track's stream`);
    return { state: 'ready', mp3: toBase64(new Uint8Array(await response.arrayBuffer())) };
  } finally {
    if (reads.get(tabId) === read) reads.delete(tabId);
  }
}

const CHUNK = 0x8000;

function toBase64(bytes: Uint8Array): string {
  let text = '';
  // In chunks: one call can't take half a million arguments.
  for (let i = 0; i < bytes.length; i += CHUNK) {
    text += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(text);
}

/**
 * Asks for the stream host from a click in the player. Chrome passes the click on with the
 * message, but only until the first await, so both calls are made before it. Firefox doesn't.
 */
async function askForStreamAccess(): Promise<StreamAccessAnswer> {
  const had = chrome.permissions.contains(STREAM_ACCESS);
  const asked = chrome.permissions.request(STREAM_ACCESS).catch(() => null);
  if (await had) return 'allowed';
  const granted = await asked;
  if (granted === null) {
    await chrome.tabs.create({ url: chrome.runtime.getURL(STREAM_ACCESS_PAGE) });
    return 'elsewhere';
  }
  // The setting may be left on from a refusal the popup didn't live to see. This yes wasn't for it.
  if (granted) await chrome.storage.local.set({ [AUTO_BPM_KEY]: false });
  return granted ? 'allowed' : 'refused';
}

/** Tells the players, since the answer may come from our own page or the popup. */
export function announceStreamAccess({ origins = [] }: chrome.permissions.Permissions): void {
  if (!STREAM_ACCESS.origins.some((origin) => origins.includes(origin))) return;
  void broadcastToTabs(BANDCAMP_MATCHES, 'streamAccessAllowed', {});
}

const NO_TAB = -1;

export const bpmHandlers = (db: CraterDb) =>
  ({
    getTrackBpm: ({ trackKey }) => trackBpm(db, trackKey),
    saveTrackBpm: async ({ trackKey, bpm }) => {
      await saveTrackBpm(db, trackKey, bpm);
      return null;
    },
    getTrackAudio: (request, sender) => readTrackAudio(request, sender.tab?.id ?? NO_TAB),
    stopTrackAudio: (_, sender) => {
      stopRead(sender.tab?.id ?? NO_TAB);
      return null;
    },
    askForStreamAccess,
  }) satisfies Partial<MessageHandlers>;
