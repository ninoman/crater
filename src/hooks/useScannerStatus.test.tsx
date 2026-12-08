// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useScannerStatus } from './useScannerStatus';

let root: Root;
let asked: number;
let answer: () => void;

function Poller() {
  useScannerStatus(1000);
  return null;
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  asked = 0;
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: () => {
        asked += 1;
        return new Promise((resolve) => {
          answer = () => resolve({ ok: true, data: null });
        });
      },
    },
  });
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('waits for a slow answer instead of asking again every tick', async () => {
  act(() => root.render(<Poller />));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(asked).toBe(1);

  await act(async () => {
    answer();
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(asked).toBe(2);
});
