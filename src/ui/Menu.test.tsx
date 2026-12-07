// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Menu } from './Menu';

let container: HTMLElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

it('opens from the keyboard to the side asked, says so, and runs the item picked', () => {
  const onOpenChange = vi.fn();
  const onVideo = vi.fn();
  act(() =>
    root.render(
      <Menu
        side="right"
        onOpenChange={onOpenChange}
        trigger={<button type="button">Save</button>}
        items={[
          { label: 'Image', onSelect: () => {} },
          { label: 'Video', onSelect: onVideo },
        ]}
      />,
    ),
  );
  act(() => {
    container
      .querySelector('button')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  expect(onOpenChange).toHaveBeenCalledWith(true);
  expect(document.querySelector('.dh-menu')?.getAttribute('data-side')).toBe('right');
  const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  expect(items.map((item) => item.textContent)).toEqual(['Image', 'Video']);
  act(() => items[1]?.click());
  expect(onVideo).toHaveBeenCalled();
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
});
