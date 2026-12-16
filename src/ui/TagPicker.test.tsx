// @vitest-environment jsdom
// In a shadow root Radix's own autofocus misses the input, so the picker focuses it itself.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { PortalContainerProvider } from './portal';
import { TagPicker } from './TagPicker';

it('focuses the input when it opens, inside a shadow root', async () => {
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const container = shadow.appendChild(document.createElement('div'));
  const root = createRoot(container);
  act(() =>
    root.render(
      <PortalContainerProvider container={container}>
        <TagPicker tags={[]} assignedIds={[]} onToggle={() => {}} onCreate={() => {}} />
      </PortalContainerProvider>,
    ),
  );

  const trigger = shadow.querySelector('button');
  trigger?.focus();
  await act(async () => trigger?.click());

  expect(shadow.activeElement?.getAttribute('aria-label')).toBe('Find or create a tag');
  act(() => root.unmount());
  host.remove();
});
