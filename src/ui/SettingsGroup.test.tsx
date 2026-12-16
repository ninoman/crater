// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { SettingsGroup } from './SettingsGroup';

let container: HTMLElement;

afterEach(() => container.remove());

it('names its settings by its title, as a fieldset', () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  act(() =>
    root.render(
      <SettingsGroup title="Listening">
        <input aria-label="Volume" />
      </SettingsGroup>,
    ),
  );

  const group = container.querySelector('fieldset');
  expect(group?.querySelector('legend')?.textContent).toBe('Listening');
  expect(group?.querySelector('input')).not.toBeNull();
  act(() => root.unmount());
});
