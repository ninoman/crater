import { afterEach, describe, expect, it, vi } from 'vitest';
import { chromeImportStateStore } from './importState';

afterEach(() => vi.unstubAllGlobals());

describe('chromeImportStateStore.save', () => {
  it('keeps both fields when two saves overlap', async () => {
    let stored: Record<string, unknown> = {};
    const tick = () => new Promise((r) => setTimeout(r, 0));
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: async (key: string) => {
            const snapshot = { [key]: stored[key] };
            await tick();
            return snapshot;
          },
          set: async (items: Record<string, unknown>) => {
            await tick();
            stored = { ...stored, ...items };
          },
        },
      },
    });

    await Promise.all([
      chromeImportStateStore.save({ phase: 'writing' }),
      chromeImportStateStore.save({ notice: null, outcome: { state: 'running' } }),
    ]);

    expect(await chromeImportStateStore.load()).toEqual({
      phase: 'writing',
      notice: null,
      outcome: { state: 'running' },
    });
  });
});
