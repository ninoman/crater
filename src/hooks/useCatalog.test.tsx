// @vitest-environment jsdom
// A dropped catalogue read isn't left showing its old failure: coming back to the tab asks again,
// which queues the reads anew (decisions §62).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CatalogResult } from '../shared/catalog';
import { useCatalog } from './useCatalog';

let container: HTMLElement;
let root: Root;
let asked: { read: boolean }[];
let answer: CatalogResult;

const reading = (queued: boolean): CatalogResult => ({
  kind: 'artist',
  releaseKey: 'a1',
  state: 'reading',
  step: { kind: 'bands', text: 'Stasis' },
  queued,
});

function Probe({ active }: { active: boolean }) {
  useCatalog('artist', 'a1', { enabled: true, active, albumBuyers: true });
  return null;
}

async function show(active: boolean) {
  await act(async () => root.render(<Probe active={active} />));
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  asked = [];
  answer = reading(false);
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: async (message: { type: string; payload: { read: boolean } }) => {
        if (message.type === 'getCatalog') asked.push({ read: message.payload.read });
        return { ok: true, data: answer };
      },
      onMessage: { addListener: () => {}, removeListener: () => {} },
    },
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it('asks again when you come back to a tab whose read was dropped', async () => {
  await show(true);
  const first = asked.length;
  expect(asked.at(-1)).toEqual({ read: true });
  await show(false);
  await show(true);
  expect(asked.length).toBe(first + 1);
  expect(asked.at(-1)).toEqual({ read: true });
});

it('leaves a read that is still queued alone', async () => {
  answer = reading(true);
  await show(true);
  const first = asked.length;
  await show(false);
  await show(true);
  expect(asked.length).toBe(first);
});
