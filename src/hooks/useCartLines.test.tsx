// @vitest-environment jsdom
// Cart buttons are optimistic: they show the change at once and go back on failure.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ItemKey } from '../bandcamp';
import { useCartLines } from './useCartLines';

let container: HTMLElement;
let root: Root;
let latest: ReturnType<typeof useCartLines>;
let answer: (result: { ok: boolean; data?: unknown; error?: string }) => void;
const URL = 'https://x.bandcamp.com/album/one';

let seen: ItemKey[] = [];
function Probe() {
  latest = useCartLines('for-you');
  return null;
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: ({ type }: { type: string }) =>
        type === 'cartKeys'
          ? Promise.resolve({ ok: true, data: seen })
          : new Promise((resolve) => {
              answer = resolve;
            }),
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

it('shows the release in the cart at once, and keeps it there once added', async () => {
  act(() => latest.toggle('a1', URL));
  expect(latest.line('a1')).toEqual({ inCart: true, status: 'saving' });

  await act(async () => answer({ ok: true, data: { status: 'done' } }));
  expect(latest.line('a1')).toEqual({ inCart: true, status: 'idle' });
});

it('takes it out on a second click', async () => {
  act(() => latest.toggle('a1', URL));
  await act(async () => answer({ ok: true, data: { status: 'done' } }));
  act(() => latest.toggle('a1', URL));

  expect(latest.line('a1')).toEqual({ inCart: false, status: 'saving' });
});

it('goes back when Bandcamp fails', async () => {
  act(() => latest.toggle('a1', URL));
  await act(async () => answer({ ok: false, error: 'cart/cb: API returned an error' }));

  expect(latest.line('a1')).toEqual({ inCart: false, status: 'error' });
});

it('opens the page of a release with nothing to pay', async () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  act(() => latest.toggle('a1', URL));
  await act(async () => answer({ ok: true, data: { status: 'free', url: URL } }));

  expect(latest.line('a1')).toEqual({ inCart: false, status: 'idle' });
  expect(open).toHaveBeenCalledWith(URL, '_blank', 'noopener');
});

it('says why for a track sold only with its album, then clears the note', async () => {
  vi.useFakeTimers();
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  act(() => latest.toggle('t1', URL));
  await act(async () => answer({ ok: true, data: { status: 'albumOnly' } }));

  expect(latest.line('t1')).toEqual({ inCart: false, status: 'albumOnly' });
  expect(open).not.toHaveBeenCalled(); // the worker opened it, in the background
  act(() => vi.advanceTimersByTime(5000));
  expect(latest.line('t1')).toEqual({ inCart: false, status: 'idle' });
  vi.useRealTimers();
});

it('shows what the cart already holds, until you change it', async () => {
  // A reload: nothing clicked on this page yet, only the worker's copy of the cart.
  seen = ['a1', 't2'];
  act(() => root.unmount());
  root = createRoot(container);
  await act(async () => root.render(<Probe />));
  seen = [];
  expect(latest.line('a1')).toEqual({ inCart: true, status: 'idle' });
  expect(latest.line('t2')).toEqual({ inCart: true, status: 'idle' });

  act(() => latest.toggle('a1', URL));
  expect(latest.line('a1')).toEqual({ inCart: false, status: 'saving' });
});

it('matches exactly: a track in the cart doesn’t put its album in, nor the other way round', async () => {
  seen = ['t2', 'a3'];
  act(() => root.unmount());
  root = createRoot(container);
  await act(async () => root.render(<Probe />));
  seen = [];
  expect(latest.line('a2').inCart).toBe(false);
  expect(latest.line('t3').inCart).toBe(false);
});
