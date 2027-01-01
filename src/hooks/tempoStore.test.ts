import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setPercent, setRange } from '../shared/tempo';

let stored: Record<string, unknown>;

/** A fresh page: the store lives as long as its module. */
async function openPage() {
  vi.resetModules();
  const { tempoStore } = await import('./tempoStore');
  tempoStore.subscribe(() => {});
  await Promise.resolve();
  return tempoStore;
}

beforeEach(() => {
  stored = {};
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async () => stored,
        set: async (items: Record<string, unknown>) => void Object.assign(stored, items),
      },
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

it('remembers the range and key lock, but not the tempo', async () => {
  const page = await openPage();
  page.update((tempo) => ({ ...setRange(tempo, 100), keyLock: true }));
  page.update((tempo) => setPercent(tempo, -35));
  expect(stored).toEqual({ playerTempo: { range: 100, keyLock: true } });

  const next = await openPage();
  expect(next.get()).toEqual({ percent: 0, range: 100, keyLock: true });
});

it('resets only the tempo', async () => {
  const page = await openPage();
  page.update((tempo) => setPercent(setRange(tempo, 16), 12));
  page.reset();
  expect(page.get()).toMatchObject({ percent: 0, range: 16 });
});

it('ignores a stored value it does not know', async () => {
  stored = { playerTempo: { range: 50, keyLock: 'yes' } };
  expect((await openPage()).get()).toEqual({ percent: 0, range: 10, keyLock: false });
});
