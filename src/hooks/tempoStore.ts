// The tempo every player uses, one per page (decisions §71). It goes back to normal speed on each
// new track; the range and key lock are kept in chrome.storage.local. A store rather than
// useSharedValue: dragging the fader changes it dozens of times a second, and the player has to
// follow at once.

import { useSyncExternalStore } from 'react';
import { createBus } from '../shared/bus';
import { DEFAULT_TEMPO, isTempoChoice, setPercent, type Tempo } from '../shared/tempo';

const CHOICE_KEY = 'playerTempo';

const bus = createBus();
let tempo = DEFAULT_TEMPO;
let loaded = false;

function show(next: Tempo): void {
  tempo = next;
  bus.notify();
}

function load(): void {
  if (loaded) return;
  loaded = true;
  chrome.storage.local.get(CHOICE_KEY).then(
    (stored) => {
      const saved: unknown = stored[CHOICE_KEY];
      if (tempo !== DEFAULT_TEMPO || !isTempoChoice(saved)) return;
      show({ ...tempo, range: saved.range, keyLock: saved.keyLock });
    },
    () => undefined, // keep the default
  );
}

export const tempoStore = {
  subscribe(listener: () => void): () => void {
    load();
    return bus.subscribe(listener);
  },
  get: () => tempo,
  update(change: (tempo: Tempo) => Tempo): void {
    const { range, keyLock } = tempo;
    show(change(tempo));
    if (tempo.range === range && tempo.keyLock === keyLock) return;
    chrome.storage.local
      .set({ [CHOICE_KEY]: { range: tempo.range, keyLock: tempo.keyLock } })
      .catch((error: unknown) => console.warn('crater: could not save the tempo choices', error));
  },
  /** Back to normal speed. */
  reset(): void {
    if (tempo.percent !== 0) show(setPercent(tempo, 0));
  },
};

export const useTempo = (): Tempo => useSyncExternalStore(tempoStore.subscribe, tempoStore.get);
