// @vitest-environment jsdom
// Start waits for the loading crate's sleeves to stand, unless motion is reduced.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sampleSummary } from './sampleSummary.testdata';
import { WrappedApp } from './WrappedApp';

const motion = vi.hoisted(() => ({ reduced: false }));
const data = vi.hoisted(() => ({ view: null as unknown }));
vi.mock('../hooks/useReducedMotion', () => ({ useReducedMotion: () => motion.reduced }));
vi.mock('../hooks/useArtPermission', () => ({
  useArtPermission: () => ({ granted: null, askOnce: async () => false }),
}));
vi.mock('../hooks/useWrapped', () => ({
  useWrapped: () => ({
    view: data.view ?? { state: 'ready', summary: sampleSummary },
    reload: () => {},
  }),
}));

let container: HTMLElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  motion.reduced = false;
  data.view = null;
});

const start = () => container.querySelector('.wr-start');

it('keeps the loading crate until its sleeves stand when the data is early', () => {
  act(() => root.render(<WrappedApp />));
  act(() => vi.advanceTimersByTime(900));
  expect(start()).toBeNull();
  expect(container.querySelector('.wr-state--busy')).not.toBeNull();
  act(() => vi.advanceTimersByTime(100));
  expect(start()).not.toBeNull();
});

it('shows Start without waiting under reduced motion', () => {
  motion.reduced = true;
  act(() => root.render(<WrappedApp />));
  act(() => vi.advanceTimersByTime(0));
  expect(start()).not.toBeNull();
});

it.each([
  [new Date(2026, 11, 6), 'Not enough in 2026 for a story yet', '3 buys so far.'],
  [new Date(2027, 0, 2), 'Not enough in 2026 for a story', '3 buys in 2026.'],
])('words too few buys for the month (%s)', (today, title, line) => {
  vi.setSystemTime(today);
  motion.reduced = true;
  data.view = { state: 'not-enough-data', reason: 'too-few-buys', buys: 3, needed: 10 };
  act(() => root.render(<WrappedApp />));
  act(() => vi.advanceTimersByTime(0));
  expect(container.querySelector('h1')?.textContent).toBe(title);
  expect(container.textContent).toContain(`${line} Wrapped needs 10`);
});
