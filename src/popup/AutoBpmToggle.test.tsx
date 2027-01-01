// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AutoBpmToggle } from './AutoBpmToggle';

let container: HTMLElement;
let root: Root;
let stored: Record<string, unknown>;
let allowed: boolean;
let answer: boolean;

const toggle = () => {
  const button = container.querySelector<HTMLButtonElement>('[role="switch"]');
  if (!button) throw new Error('no switch');
  return button;
};
const isOn = () => toggle().getAttribute('aria-checked') === 'true';
const open = () => act(async () => root.render(<AutoBpmToggle />));
const press = () => act(async () => toggle().click());

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  stored = {};
  allowed = false;
  answer = true;
  vi.stubGlobal('chrome', {
    permissions: { contains: async () => allowed, request: async () => answer },
    storage: {
      local: {
        get: async () => stored,
        set: async (items: Record<string, unknown>) => void Object.assign(stored, items),
      },
      onChanged: { addListener: () => {}, removeListener: () => {} },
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

it('asks for access when turned on, and applies at once', async () => {
  await open();
  expect(isOn()).toBe(false);
  await press();
  expect(isOn()).toBe(true);
  expect(stored).toEqual({ autoBpm: true });
});

it('goes back to off when access is refused, and says why', async () => {
  answer = false;
  await open();
  await press();
  expect(isOn()).toBe(false);
  expect(stored).toEqual({ autoBpm: false });
  expect(container.textContent).toContain('Turn it on to be asked again');
});

it('shows off once access was removed', async () => {
  stored = { autoBpm: true };
  await open();
  expect(isOn()).toBe(false);
});
