// @vitest-environment jsdom
// The filter bar's layout: search first and a toggle that is only greyed out, so picking tags
// never moves the search box.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { FilterControls } from './FilterControls';

let container: HTMLElement;
let root: Root;

const tags = [
  { id: 1, name: 'ambient' },
  { id: 2, name: 'techno' },
];

function render(tagIds: number[], allTags = tags) {
  act(() =>
    root.render(
      <FilterControls
        tags={allTags}
        filter={{ tagIds, mode: 'all', query: '' }}
        onChange={() => {}}
        modeLabel="Show releases with"
        searchLabel="Search"
        onOpenAsStack={() => {}}
      />,
    ),
  );
}
const controls = () => [...container.querySelectorAll<HTMLElement>('input, button')];
const radios = () => [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')];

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

it.each([[[]], [[1]], [[1, 2]]])('puts search first, then all/any, with %j picked', (tagIds) => {
  render(tagIds);
  const [first, second, third] = controls();
  expect(first?.getAttribute('aria-label') ?? first?.getAttribute('placeholder')).toBe('Search');
  expect([second, third]).toEqual(radios());
  expect(radios().map((radio) => radio.disabled)).toEqual(Array(2).fill(tagIds.length < 2));
});

it('puts the chips on their own row after the controls', () => {
  render([1]);
  const row = container.querySelector('.dh-tag-bar__controls');
  expect(row?.nextElementSibling?.className).toBe('dh-tag-bar__tags');
  expect(row?.textContent).toContain('Open as stack');
});

it('shows only the search without tags', () => {
  render([], []);
  expect(controls()).toHaveLength(1);
});
