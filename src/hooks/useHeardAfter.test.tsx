// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { useHeardAfter } from './useHeardAfter';

let seen: { readonly current: number };

function Probe() {
  seen = useHeardAfter();
  return null;
}

async function mount() {
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(<Probe />));
  return root;
}

afterEach(() => vi.unstubAllGlobals());

it('reads the saved seconds', async () => {
  vi.stubGlobal('chrome', {
    storage: { local: { get: async () => ({ settings: { heardAfterSeconds: 5 } }) } },
  });
  await mount();
  expect(seen.current).toBe(5);
});

it('keeps 30 while nothing is saved or storage fails', async () => {
  vi.stubGlobal('chrome', { storage: { local: { get: async () => ({}) } } });
  await mount();
  expect(seen.current).toBe(30);
  vi.stubGlobal('chrome', {
    storage: { local: { get: async () => Promise.reject(new Error('gone')) } },
  });
  await mount();
  expect(seen.current).toBe(30);
});
