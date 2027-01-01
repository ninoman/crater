// The BPM of the track in the page's player (decisions §72). One analysis at a time: a new track
// cancels the last one's, and a late answer is never shown on another track.

import { useSyncExternalStore } from 'react';
import type { PreviewTrack } from '../bandcamp';
import { AUTO_BPM_KEY, type Bpm } from '../shared/bpm';
import { createBus } from '../shared/bus';
import { onWorkerEvent, sendMessage } from '../shared/messages';
import { detectBpm } from './detectBpm';

export type BpmView = { state: 'unknown' } | { state: 'detecting' } | { state: 'known'; bpm: Bpm };

const bus = createBus();
let track: PreviewTrack | null = null;
/** Null without a track, and while its saved result is looked up. */
let view: BpmView | null = null;
/** The user asked for this track's BPM, and the browser is asking them about access. */
let waiting = false;
let listening = false;

function show(next: BpmView | null): void {
  view = next;
  bus.notify();
}

function setTrack(next: PreviewTrack | null): void {
  if (next === track) return;
  if (view?.state === 'detecting') void sendMessage('stopTrackAudio', {}).catch(() => undefined);
  track = next;
  waiting = false;
  const trackKey = next?.itemKey ?? null;
  show(next && trackKey === null ? { state: 'unknown' } : null);
  if (trackKey === null) return;
  const showSaved = (saved: { bpm: Bpm } | null) => {
    if (track === next) show(saved ? { state: 'known', ...saved } : { state: 'unknown' });
  };
  sendMessage('getTrackBpm', { trackKey }).then(showSaved, () => showSaved(null));
}

async function detect(): Promise<void> {
  const current = track;
  if (!current || view?.state !== 'unknown') return;
  waiting = false;
  show({ state: 'detecting' });
  const { streamUrl, duration, itemKey } = current;
  let result: BpmView = { state: 'unknown' };
  try {
    const found = await detectBpm(async (part) => {
      if (track !== current) return null;
      const audio = await sendMessage('getTrackAudio', { streamUrl, duration, part });
      return audio.state === 'ready' ? audio.mp3 : null;
    });
    if (found) {
      result = { state: 'known', ...found };
      if (itemKey !== null) {
        sendMessage('saveTrackBpm', { trackKey: itemKey, ...found }).catch((error: unknown) =>
          console.warn('crater: could not save the BPM', error),
        );
      }
    }
  } catch (error) {
    if (track === current) console.warn('crater: could not detect the BPM', error);
  }
  if (track === current) show(result);
}

/** From a click only: it may have to ask for access. */
function ask(): void {
  const current = track;
  waiting = true;
  if (!listening) {
    listening = true;
    onWorkerEvent('streamAccessAllowed', () => void (waiting && detect()));
  }
  sendMessage('askForStreamAccess', {}).then(
    (answer) => {
      if (track !== current || !waiting) return;
      if (answer === 'allowed') void detect();
      else if (answer === 'refused') waiting = false;
    },
    // The worker may not outlive a question left open; its event still comes.
    () => undefined,
  );
}

/** Detects the playing track's BPM if the setting says so. */
async function detectIfOn(): Promise<void> {
  const current = track;
  const stored = await chrome.storage.local.get(AUTO_BPM_KEY);
  if (stored[AUTO_BPM_KEY] === true && track === current) await detect();
}

export const bpmStore = { setTrack, ask, detectIfOn };

const getView = () => view;
export const useBpm = (): BpmView | null => useSyncExternalStore(bus.subscribe, getView);
