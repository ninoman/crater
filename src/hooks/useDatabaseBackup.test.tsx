// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type DatabaseBackupStatus, useDatabaseBackup } from './useDatabaseBackup';

let root: Root;
let stored: Record<string, unknown>;
let answer: (run: unknown) => void;
let seen: DatabaseBackupStatus;

function Probe() {
  seen = useDatabaseBackup().status;
  return null;
}

const flush = () => act(async () => {});

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  stored = {};
  vi.stubGlobal('chrome', {
    storage: { local: { get: async (key: string) => ({ [key]: stored[key] }) } },
    // A worker busy importing: no answer until the test gives one.
    runtime: {
      sendMessage: () =>
        new Promise((resolve) => {
          answer = (run) => resolve({ ok: true, data: run });
        }),
    },
  });
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it('shows a running import at once, from storage, while the worker is slow to answer', async () => {
  stored.import = { phase: 'snapshotting', notice: null, outcome: { state: 'running' } };
  act(() => root.render(<Probe />));
  await flush();
  expect(seen).toEqual({ state: 'importing', phase: 'snapshotting' });
});

it('is loading, not idle, until the worker answers', async () => {
  act(() => root.render(<Probe />));
  await flush();
  expect(seen).toEqual({ state: 'loading' });

  answer(null);
  await flush();
  expect(seen).toEqual({ state: 'idle' });
});
