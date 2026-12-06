// @vitest-environment jsdom
// The Wrapped pill: a button that opens the story, never one of the page's tabs.
import { afterEach, expect, it, vi } from 'vitest';
import { injectWrappedTab } from './wrappedTab';

afterEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

function tabBar(): void {
  document.body.innerHTML = `<div id="grids">
    <ol id="grid-tabs">
      <li data-tab="collection" class="active"><span class="tab-title">collection</span></li>
    </ol>
  </div>`;
}

it('adds a labelled button that opens Wrapped and leaves the selected tab alone', () => {
  tabBar();
  const bandcamp = vi.fn();
  document.querySelector('#grid-tabs')?.addEventListener('click', bandcamp);
  const onOpen = vi.fn();
  injectWrappedTab(document, onOpen);

  const button = document.querySelector<HTMLButtonElement>('#grid-tabs li:last-child button');
  expect(button?.getAttribute('aria-label')).toBe('Open Crater Wrapped in a new tab');
  expect(button?.textContent).toBe('wrapped');
  button?.click();
  expect(onOpen).toHaveBeenCalledOnce();
  expect(bandcamp).not.toHaveBeenCalled();
  expect(document.querySelector('#grid-tabs .active')?.getAttribute('data-tab')).toBe('collection');
  expect(window.location.hash).toBe('');
});

it('adds nothing when the tab bar is missing', () => {
  injectWrappedTab(document, () => {});
  expect(document.querySelector('button')).toBeNull();
});
