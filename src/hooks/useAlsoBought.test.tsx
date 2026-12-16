// @vitest-environment jsdom
// Re-scores re-sort Also bought until its order is held, then wait for the new order to be asked for.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemKey } from '../bandcamp';
import type { AlsoBoughtResult, AlsoBoughtRow } from '../shared/alsoBought';
import { useAlsoBought } from './useAlsoBought';

let container: HTMLElement;
let root: Root;
let listener: (message: unknown) => void;
let latest: ReturnType<typeof useAlsoBought>;
let answer: AlsoBoughtResult;

function result(...keys: ItemKey[]): AlsoBoughtResult {
  const rows = keys.map(
    (matchKey): AlsoBoughtRow => ({
      matchKey,
      title: matchKey,
      artist: 'Artist',
      label: null,
      url: '',
      coverUrl: null,
      reason: { kind: 'same-artist' },
      followed: null,
      heard: false,
      hide: { band: null, label: null },
    }),
  );
  return { releaseKey: 'a1', rows, warmup: null };
}

function Probe({ hideHeard = false }: { hideHeard?: boolean }) {
  latest = useAlsoBought('a1', true, { hideHeard, albumBuyers: true });
  return null;
}

const shown = () =>
  (latest.view.state === 'ready' ? latest.view.data.rows : []).map((r) => r.matchKey);

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  answer = result('a2', 'a3');
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: async () => ({ ok: true, data: answer }),
      onMessage: {
        addListener: (handle: (message: unknown) => void) => {
          listener = handle;
        },
        removeListener: () => {},
      },
    },
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<Probe />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it('re-sorts on re-scores until the order is held', () => {
  act(() => listener({ event: 'alsoBought', payload: result('a3', 'a2') }));
  expect(shown()).toEqual(['a3', 'a2']);
  expect(latest.reorder).toBeNull();
});

it('once held, keeps the shown order through a re-score and applies the new one on reorder', () => {
  expect(shown()).toEqual(['a2', 'a3']);
  expect(latest.reorder).toBeNull();

  act(() => latest.holdOrder());
  act(() => listener({ event: 'alsoBought', payload: result('a4', 'a3', 'a2') }));
  expect(shown()).toEqual(['a2', 'a3', 'a4']);

  act(() => latest.reorder?.());
  expect(shown()).toEqual(['a4', 'a3', 'a2']);
  expect(latest.reorder).toBeNull();
});

describe('with Hide heard on', () => {
  // With the switch on a push only asks again, and the worker answers without heard releases.
  const rescore = (...keys: ItemKey[]) => {
    answer = result(...keys);
    return act(async () => listener({ event: 'alsoBought', payload: answer }));
  };

  beforeEach(async () => {
    answer = result('a2', 'a3', 'a4');
    await act(async () => root.render(<Probe hideHeard />));
    act(() => latest.setHeard('a3', true, false));
  });

  it('keeps a release marked heard in place through re-scores', async () => {
    await rescore('a2', 'a4');
    expect(shown()).toEqual(['a2', 'a3', 'a4']);
    await rescore('a2', 'a4');
    expect(shown()).toEqual(['a2', 'a3', 'a4']);
  });

  it('drops it on re-sort', async () => {
    await rescore('a2', 'a4');
    act(() => latest.reorder?.());
    expect(shown()).toEqual(['a2', 'a4']);
    expect(latest.reorder).toBeNull();
  });

  it('drops it when the list is reopened', async () => {
    answer = result('a2', 'a4');
    act(() => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<Probe hideHeard />));
    expect(shown()).toEqual(['a2', 'a4']);
  });

  it('drops it at once when hidden', async () => {
    answer = result('a2', 'a4');
    await act(async () => latest.hide({ kind: 'release', matchKey: 'a3' }));
    expect(shown()).toEqual(['a2', 'a4']);
  });

  it('leaves out a release that left without being heard', async () => {
    await rescore('a2', 'a3');
    expect(shown()).toEqual(['a2', 'a3']);
  });
});
