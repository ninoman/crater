// @vitest-environment jsdom
// The × on a filter chip: it asks first, and only Confirm deletes the tag.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useTagDeletion } from '../../hooks/useTagDeletion';
import { PortalContainerProvider } from '../../ui';
import { DeleteTagDialog } from './DeleteTagDialog';
import { FilterControls } from './FilterControls';

const remove = vi.fn(async (_id: number) => {});
vi.mock('../../hooks/useTags', () => ({
  useTags: () => ({
    remove,
    exportBackup: async () => ({
      version: 2,
      tags: [{ name: 'ambient', assignments: [['band', 1]], items: ['a1', 'a2', 'a3'] }],
    }),
  }),
}));

let container: HTMLElement;
let root: Root;
const onChange = vi.fn();

function Harness() {
  const deletion = useTagDeletion(() => {});
  return (
    <PortalContainerProvider container={container}>
      <FilterControls
        tags={[{ id: 7, name: 'ambient' }]}
        filter={{ tagIds: [], mode: 'all', query: '' }}
        onChange={onChange}
        modeLabel="Show releases with"
        searchLabel="Search"
        onDeleteTag={deletion.ask}
      />
      <DeleteTagDialog {...deletion} />
    </PortalContainerProvider>
  );
}

const dialog = () => container.querySelector('[role="dialog"]');
const click = (element: HTMLElement | null | undefined) => {
  if (!element) throw new Error('nothing to click');
  return act(async () => element.click());
};
const button = (text: string) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent === text);
const ask = () => click(container.querySelector<HTMLElement>('[aria-label="Delete tag ambient"]'));

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Harness />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

it('asks with what the tag is on, without toggling the filter', async () => {
  expect(dialog()).toBeNull();
  await ask();
  expect(dialog()?.textContent).toContain('Delete tag “ambient”?');
  expect(dialog()?.textContent).toContain('3 releases and 1 account you follow');
  expect(onChange).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it('keeps the tag on Cancel', async () => {
  await ask();
  await click(button('Cancel'));
  expect(dialog()).toBeNull();
  expect(remove).not.toHaveBeenCalled();
});

it('deletes the tag on Confirm and closes', async () => {
  await ask();
  await click(button('Delete tag'));
  expect(remove).toHaveBeenCalledExactlyOnceWith(7);
  expect(dialog()).toBeNull();
});
