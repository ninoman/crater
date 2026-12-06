// @vitest-environment jsdom
// The hook asks the worker over the real message bus, answered by the real builder on a
// synthetic database.
import 'fake-indexeddb/auto';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NOW, seedYear, YEAR } from '../../tests/wrappedDb';
import { wrappedBuilder } from '../background/wrapped/build';
import { CraterDb } from '../db';
import { listenForMessages, type MessageHandlers } from '../shared/messages';
import { useWrapped } from './useWrapped';

let db: CraterDb;
let container: HTMLElement;
let root: Root;
let latest: ReturnType<typeof useWrapped>;
let fail = false;

function Probe({ year }: { year: number }) {
  latest = useWrapped(year);
  return null;
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  await seedYear(db);
  fail = false;

  type Listener = (message: unknown, sender: unknown, respond: (r: unknown) => void) => void;
  let listener: Listener | undefined;
  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: { addListener: (added: Listener) => (listener = added) },
      sendMessage: (message: unknown) =>
        fail
          ? Promise.reject(new Error('worker gone'))
          : new Promise((resolve) => listener?.(message, {}, resolve)),
    },
  });
  const wrapped = wrappedBuilder(
    db,
    () => NOW,
    () => 'Europe/Berlin',
  );
  const handlers: Pick<MessageHandlers, 'getWrapped'> = {
    getWrapped: ({ year }) => wrapped.get(year),
  };
  listenForMessages(handlers as MessageHandlers);

  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  await db.delete();
});

async function render(year: number) {
  await act(async () => root.render(<Probe year={year} />));
  await vi.waitFor(() => expect(latest.view.state).not.toBe('loading'));
}

it('loads the summary', async () => {
  await render(YEAR);
  expect(latest.view.state).toBe('ready');
  if (latest.view.state === 'ready') expect(latest.view.summary.slides).toHaveLength(15);
});

it('says when the year has too little data', async () => {
  await render(YEAR - 1);
  expect(latest.view).toEqual({
    state: 'not-enough-data',
    reason: 'too-few-buys',
    buys: 2,
    needed: 10,
  });
});

it('shows an error, and loads again on reload', async () => {
  fail = true;
  await render(YEAR);
  expect(latest.view).toEqual({ state: 'error', error: 'Error: worker gone' });

  fail = false;
  act(() => latest.reload());
  await vi.waitFor(() => expect(latest.view.state).toBe('ready'));
});
