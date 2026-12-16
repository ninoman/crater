// @vitest-environment jsdom
// The profile's Stack sidebar, collapsed by default, and the ready callout (decisions §59).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { StackSummary } from '../../shared/stacks';
import { TaggingProvider } from '../shared/tagging';
import { picks, status, summary } from './stackFixtures';
import { ProfileStackSidebar } from './ProfileStackSidebar';

let container: HTMLElement;
let root: Root;
let stored: Record<string, unknown>;
let listed: StackSummary[];

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  stored = {};
  listed = [summary()];
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string) => (key in stored ? { [key]: stored[key] } : {}),
        set: async (values: Record<string, unknown>) => void Object.assign(stored, values),
      },
      onChanged: { addListener: () => {}, removeListener: () => {} },
    },
    runtime: {
      sendMessage: async (message: { type: string }) => {
        switch (message.type) {
          case 'cartKeys':
            return { ok: true, data: [] };
          case 'listStacks':
            return { ok: true, data: listed };
          case 'getStackPicks':
            return { ok: true, data: picks() };
          case 'getScannerStatus':
            return { ok: false, error: 'not faked' };
          default:
            return { ok: true, data: true };
        }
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

async function render() {
  await act(async () =>
    root.render(
      <TaggingProvider value>
        <ProfileStackSidebar />
      </TaggingProvider>,
    ),
  );
}

function button(label: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((b) => b.textContent === label);
  if (!found) throw new Error(`No ${label} button in: ${container.textContent}`);
  return found;
}

it('starts collapsed, and opens to the Stack tab with its own open state', async () => {
  await render();
  expect(container.querySelector('.dh-panel')).toBeNull();
  await act(async () => button('Stack').click());
  expect(stored).toMatchObject({ profileSidebarOpen: true });
  expect(stored).not.toHaveProperty('sidebarOpen');
  expect(container.textContent).toContain('Late night dub');
});

it('calls out a stack that finished reading, and opens it', async () => {
  stored.stacksAwaited = [1];
  await render();
  expect(container.textContent).toContain('Late night dub is ready · 2 picks');
  await act(async () => button('Open').click());
  expect(stored).toMatchObject({ activeStack: 1, profileSidebarOpen: true, stacksAwaited: [] });
});

it('steps aside with Not now', async () => {
  stored.stacksAwaited = [1];
  await render();
  await act(async () => button('Not now').click());
  expect(container.textContent).not.toContain('is ready');
  // The next page doesn't repeat it.
  act(() => root.unmount());
  root = createRoot(container);
  await render();
  expect(container.textContent).not.toContain('is ready');
});

it('says nothing while the stack still reads', async () => {
  listed = [summary({ status: status({ reading: 2 }) })];
  stored.stacksArmed = [1];
  await render();
  expect(container.textContent).not.toContain('is ready');
  expect(stored).toMatchObject({ stacksArmed: [], stacksAwaited: [1] });
});
