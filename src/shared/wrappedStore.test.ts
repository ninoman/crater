import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshPromo } from './wrappedEntry';
import {
  forgetWrapped,
  isWrappedEnabled,
  loadWrappedEntry,
  syncWrappedFlag,
  updateWrappedPromo,
  WRAPPED_PROMO_KEY,
  WRAPPED_SYNCED_KEY,
} from './wrappedStore';

let stored: Record<string, unknown>;

beforeEach(() => {
  stored = { [WRAPPED_SYNCED_KEY]: true };
  const pick = (keys: string | string[]) =>
    Object.fromEntries(
      [keys]
        .flat()
        .filter((k) => k in stored)
        .map((k) => [k, stored[k]]),
    );
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (keys: string | string[]) => pick(keys),
        set: async (items: Record<string, unknown>) => void Object.assign(stored, items),
        remove: async (keys: string[]) => {
          for (const key of keys) delete stored[key];
        },
      },
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const DECEMBER = new Date(2026, 11, 6);

describe('the Wrapped flag', () => {
  it('is off until a page URL turns it on, and stays until one turns it off', async () => {
    expect(await isWrappedEnabled()).toBe(false);
    await syncWrappedFlag('?wrapped=1');
    await syncWrappedFlag('');
    expect(await isWrappedEnabled()).toBe(true);
    await syncWrappedFlag('?wrapped=0');
    expect(await isWrappedEnabled()).toBe(false);
  });
});

describe('loadWrappedEntry', () => {
  it('is null until the first full sync has finished, then on', async () => {
    delete stored[WRAPPED_SYNCED_KEY];
    await syncWrappedFlag('?wrapped=1');
    expect(await loadWrappedEntry(DECEMBER)).toBeNull();
    stored[WRAPPED_SYNCED_KEY] = true;
    expect(await loadWrappedEntry(DECEMBER)).not.toBeNull();
  });

  it('is null while the flag is off or out of season', async () => {
    expect(await loadWrappedEntry(DECEMBER)).toBeNull();
    await syncWrappedFlag('?wrapped=1');
    expect(await loadWrappedEntry(new Date(2027, 1, 1))).toBeNull();
  });

  it('still reads a promo stored with the retired cardDismissed field', async () => {
    await syncWrappedFlag('?wrapped=1');
    stored[WRAPPED_PROMO_KEY] = { ...freshPromo(2026), viewedAt: 1, cardDismissed: true };
    expect((await loadWrappedEntry(DECEMBER))?.promo.viewedAt).toBe(1);
  });

  it("gives this season's promotion once on", async () => {
    await syncWrappedFlag('?wrapped=1');
    stored[WRAPPED_PROMO_KEY] = { ...freshPromo(2025), viewedAt: 1 };
    expect(await loadWrappedEntry(DECEMBER)).toEqual({
      season: { year: 2026, final: false },
      promo: freshPromo(2026),
    });
  });
});

describe('updateWrappedPromo and forgetWrapped', () => {
  it('records changes while on, and forgets them all', async () => {
    vi.useFakeTimers({ now: DECEMBER, toFake: ['Date'] });
    await updateWrappedPromo((p) => ({ ...p, calloutShows: 1 }));
    expect(stored[WRAPPED_PROMO_KEY]).toBeUndefined();
    await syncWrappedFlag('?wrapped=1');
    await updateWrappedPromo((p) => ({ ...p, calloutShows: 1 }));
    expect(stored[WRAPPED_PROMO_KEY]).toEqual({ ...freshPromo(2026), calloutShows: 1 });
    await forgetWrapped();
    expect(stored[WRAPPED_PROMO_KEY]).toBeUndefined();
    vi.useRealTimers();
  });
});
