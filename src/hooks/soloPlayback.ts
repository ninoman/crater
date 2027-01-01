// One tab sounds at a time (decisions §70): the newest request for sound wins. Each tab keeps its
// own times and the worker only passes them on, so it may sleep in between.

import { onWorkerEvent, sendMessage } from '../shared/messages';

/** When this page's user last asked for sound. */
let askedAt = 0;
/** The newest request in another tab that we gave way to. */
let takenAt = 0;

export const soloPlayback = {
  asked(): void {
    askedAt = Date.now();
  },
  /** Whether sound may start here unprompted: a load finishing, or the queue moving on. */
  mayPlay: (): boolean => askedAt >= takenAt,
  /** Tells the other tabs to pause. */
  started(): void {
    sendMessage('playStarted', { at: askedAt }).catch((error: unknown) =>
      console.warn('crater: could not pause other tabs', error),
    );
  },
  /** Calls `pause` when a later request in another tab starts playing. */
  onTakenOver(pause: () => void): () => void {
    return onWorkerEvent('playStarted', ({ at }) => {
      if (at <= askedAt) return;
      takenAt = Math.max(takenAt, at);
      pause();
    });
  },
};
