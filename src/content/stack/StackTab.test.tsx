// @vitest-environment jsdom
// The Stack tab in every state of decisions §36 and the Stacks doc.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Stacks } from '../../hooks/useStacks';
import type { StackPicksResult, StackSummary } from '../../shared/stacks';
import type { NoticeItem } from '../../ui';
import { TaggingProvider } from '../shared/tagging';
import { pick, picks, release, status, summary } from './stackFixtures';
import { StackTab } from './StackTab';

let container: HTMLElement;
let root: Root;
let answer: StackPicksResult | null;
let listener: ((message: unknown) => void) | null;
let sent: { type: string; payload: unknown }[];

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  answer = picks();
  listener = null;
  sent = [];
  vi.stubGlobal('chrome', {
    storage: {
      local: { get: async () => ({}), set: async () => {} },
      onChanged: { addListener: () => {}, removeListener: () => {} },
    },
    runtime: {
      sendMessage: async (message: { type: string; payload: unknown }) => {
        sent.push(message);
        switch (message.type) {
          case 'getStackPicks':
            return { ok: true, data: answer };
          case 'cartKeys':
            return { ok: true, data: [] };
          case 'listStacks':
            return { ok: true, data: [] };
          default:
            return { ok: true, data: true };
        }
      },
      onMessage: {
        addListener: (handle: (message: unknown) => void) => {
          listener = handle;
        },
        removeListener: () => {},
      },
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

function fakeStacks(over: Partial<Stacks> = {}): Stacks {
  const listed: StackSummary[] = [
    summary(),
    summary({ id: 7, name: 'warehouse', kind: 'tag', tagId: 3 }),
  ];
  return {
    view: { state: 'ready', stacks: listed },
    activeId: 1,
    active: listed[0] ?? null,
    setActive: vi.fn(),
    add: vi.fn(async () => {}),
    create: vi.fn(async () => {}),
    rename: vi.fn(async () => {}),
    duplicate: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    openTag: vi.fn(async () => {}),
    ...over,
  };
}

interface RenderOptions {
  stacks?: Stacks;
  onRelease?: boolean;
  visible?: boolean;
  tagging?: boolean;
  notices?: NoticeItem[];
}

async function render({
  stacks = fakeStacks(),
  onRelease = true,
  visible = true,
  tagging = true,
  notices = [],
}: RenderOptions = {}) {
  await act(async () =>
    root.render(
      <TaggingProvider value={tagging}>
        <StackTab
          stacks={stacks}
          release={onRelease ? { itemKey: 'a9' } : null}
          visible={visible}
          notices={notices}
        />
      </TaggingProvider>,
    ),
  );
  return stacks;
}

const text = () => container.textContent ?? '';
function button(label: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((b) => b.textContent === label);
  if (!found) throw new Error(`No ${label} button in: ${text()}`);
  return found;
}
const types = () => sent.map((message) => message.type);

describe('no active stack', () => {
  it('invites you to start one on a release page', async () => {
    const stacks = await render({ stacks: fakeStacks({ activeId: null, active: null }) });
    expect(text()).toContain('Add a release to start a stack');
    act(() => button('Add to stack').click());
    expect(stacks.create).toHaveBeenCalledWith(['a9']);
  });

  it('points to ticking releases or a tag on your profile', async () => {
    await render({ stacks: fakeStacks({ activeId: null, active: null }), onRelease: false });
    expect(text()).toContain('Tick releases in your collection or wishlist, or pick a tag.');
  });

  it('leaves tags out with tags off', async () => {
    await render({
      stacks: fakeStacks({ activeId: null, active: null }),
      onRelease: false,
      tagging: false,
    });
    expect(text()).toContain('Tick releases in your collection or wishlist.');
    expect(container.querySelector('optgroup[label="From tags"]')).toBeNull();
  });
});

describe('the picker', () => {
  it('lists your stacks, then tag stacks, with how far each has read', async () => {
    await render();
    const groups = [...container.querySelectorAll('optgroup')].map((g) => g.label);
    expect(groups).toEqual(['Your stacks', 'From tags']);
    expect(container.querySelector('option')?.textContent).toBe('Late night dub · ready');
  });

  it('picks another stack', async () => {
    const stacks = await render();
    const select = container.querySelector('select');
    if (!select) throw new Error('no select');
    act(() => {
      select.value = '7';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(stacks.setActive).toHaveBeenCalledWith(7);
  });
});

describe('an active stack', () => {
  it('shows picks with via N of M, the built line and Add this release', async () => {
    const stacks = await render();
    expect(container.querySelector('ul[aria-label="Stack picks"]')).not.toBeNull();
    expect(text()).toContain('via 2 of 3 · 7 buyers');
    expect(text()).toContain('Built from 3 releases');
    act(() => button('+ Add this release').click());
    expect(stacks.add).toHaveBeenCalledWith(['a9'], 1);
  });

  it('offers no Add this release when the open release is in it', async () => {
    answer = picks({ releases: [release('a9'), release('a2')], counted: 2 });
    await render();
    expect(text()).toContain('Built from 2 releases');
    expect(() => button('+ Add this release')).toThrow();
  });

  it('loads only while the tab is visible, and marks the stack opened', async () => {
    await render({ visible: false });
    expect(types()).not.toContain('getStackPicks');
    await render();
    expect(types()).toEqual(expect.arrayContaining(['getStackPicks', 'markStackOpened']));
  });

  it('follows pushes for its own stack only', async () => {
    await render();
    act(() => listener?.({ event: 'stackPicks', payload: picks({ stackId: 2, rows: [] }) }));
    expect(text()).toContain('Pick a101');
    act(() => listener?.({ event: 'stackPicks', payload: picks({ rows: [pick('a109')] }) }));
    expect(text()).toContain('Pick a109');
    expect(text()).not.toContain('Pick a101');
  });

  it('shows one release as a draft', async () => {
    answer = picks({ releases: [release('a1')], counted: 1 });
    await render();
    expect(container.querySelector('ul[aria-label="So far, just this one"]')).not.toBeNull();
    expect(text()).toContain('Add one more release to blend.');
  });

  it('reads with skeleton rows before any picks', async () => {
    answer = picks({ rows: [], status: status({ ready: 1, reading: 2 }) });
    await render();
    expect(text()).toContain('Reading buyer lists · 1 of 3 releases ready');
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('shows early picks while reading', async () => {
    answer = picks({ status: status({ ready: 1, reading: 2 }) });
    await render();
    expect(container.querySelector('ul[aria-label="Early picks"]')).not.toBeNull();
    expect(container.querySelector('[role="progressbar"], progress')).not.toBeNull();
  });

  it('says how many stacks it is queued behind', async () => {
    answer = picks({ status: status({ ahead: 2, unread: 3, ready: 0 }) });
    await render();
    expect(text()).toContain('Queued behind 2 stacks');
  });

  it('offers Read these for releases not read', async () => {
    answer = picks({
      releases: [release('a1'), release('a2', { read: 'unread' })],
      status: status({ ready: 1, unread: 1 }),
    });
    await render();
    expect(text()).toContain('1 not read');
    expect(text()).toContain('not read');
    await act(async () => button('Read these').click());
    expect(types()).toContain('readStack');
  });

  it('marks thin releases and ones with no buyers', async () => {
    answer = picks({
      releases: [release('a1', { thin: true }), release('a2', { noBuyers: true }), release('a3')],
    });
    await render();
    expect(text()).toContain('counts little');
    expect(text()).toContain('No buyers listed');
    expect(
      container.querySelector('[aria-label="Why Artist – Title a1 counts little"]'),
    ).not.toBeNull();
  });

  it('removes a release from an own stack', async () => {
    await render();
    const remove = container.querySelector<HTMLButtonElement>(
      '[aria-label="Remove Artist – Title a2 from this stack"]',
    );
    await act(async () => remove?.click());
    expect(sent).toContainEqual({
      type: 'removeStackItem',
      payload: { stackId: 1, itemKey: 'a2' },
    });
  });

  it('says when buyers have nothing in common, and offers Lately', async () => {
    answer = picks({ rows: [] });
    await render();
    expect(text()).toContain('Buyers of these releases don’t overlap yet.');
    await act(async () => button('Try Lately').click());
    expect(sent).toContainEqual({ type: 'setStackMode', payload: { stackId: 1, mode: 'lately' } });
    await act(async () => button('Read more buyers').click());
    expect(types()).toContain('readStack');
  });

  it('says when nothing recent is read, and offers Common ground', async () => {
    answer = picks({ rows: [], mode: 'lately', lately: { countingBuyers: 0, totalBuyers: 40 } });
    await render();
    expect(text()).toContain('None of these buyers’ recent purchases are read yet.');
    await act(async () => button('Common ground').click());
    expect(sent).toContainEqual({
      type: 'setStackMode',
      payload: { stackId: 1, mode: 'common-ground' },
    });
  });

  it('says when everything is filtered out', async () => {
    answer = picks({ rows: [], everythingFiltered: true });
    await render();
    expect(text()).toContain('You already own or hid everything these buyers have in common.');
  });

  it('hints that a large tag leans toward your overall taste', async () => {
    answer = picks({
      kind: 'tag',
      releases: [release('a1'), release('a2', { skipped: true, read: 'unread' })],
    });
    await render();
    expect(text()).toContain('Large tags lean toward your overall taste.');
    // Tag stacks grow with their tag.
    expect(container.querySelector('[aria-label^="Remove"]')).toBeNull();
  });

  it('says when the daily budget is used, and keeps the picks', async () => {
    answer = picks({ status: status({ reading: 1, waitingForBudget: true }) });
    await render();
    expect(text()).toContain('Crater has used today’s requests.');
    expect(text()).toContain('Pick a101');
  });

  it('shows the scanner notices', async () => {
    await render({
      notices: [{ id: 'paused', tone: 'warning', title: 'Queue paused.', detail: 'Resume it.' }],
    });
    expect(text()).toContain('Queue paused.');
  });

  it('switches mode with the Common ground / Lately switch', async () => {
    await render();
    const lately = container.querySelector<HTMLInputElement>('input[value="lately"]');
    await act(async () => lately?.click());
    expect(sent).toContainEqual({ type: 'setStackMode', payload: { stackId: 1, mode: 'lately' } });
  });

  it('clears a stack that is gone', async () => {
    answer = null;
    const stacks = await render();
    expect(stacks.setActive).toHaveBeenCalledWith(null);
  });

  it('says when the worker is unreachable', async () => {
    await render({ stacks: fakeStacks({ view: { state: 'error', error: 'x' } }) });
    expect(text()).toContain('Background worker unreachable');
  });
});
