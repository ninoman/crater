// @vitest-environment jsdom
// The whole wishlist and collection tabs against a fake worker: takeover on first open, cards
// with their tags, filtering, bulk tagging and the empty state.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { playerStore } from '../../hooks/playerStore';
import { PlayerHost } from '../player/PlayerHost';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureText } from '../../../tests/fixtures';
import { flushObservers } from '../../../tests/followingTabDom';
import type { TagRecord } from '../../shared/following';
import type { SyncStatus, SyncStep } from '../../shared/sync';
import type { ListedItem } from '../../shared/itemList';
import { notifyFollowingChanged } from '../../hooks/followingChanges';
import { mountItemList } from './mountItemList';
import { COLLECTION, WISHLIST } from './lists';

const TAGS: TagRecord[] = [
  { id: 1, name: 'dub', nameKey: 'dub' },
  { id: 2, name: 'techno', nameKey: 'techno' },
];
let items: ListedItem[];
let collection: ListedItem[];
let hidden: ListedItem[];
let gifts: ListedItem[];
let status: SyncStatus;
let stored: Record<string, unknown>;
const assigned: unknown[] = [];
const stackEdits: { type: string; payload: unknown }[] = [];
const reorders: unknown[] = [];
const hides: unknown[] = [];
const notes: unknown[] = [];
let hideAnswer: unknown;

function wish(n: number, tagIds: number[], extra: Partial<ListedItem> = {}): ListedItem {
  return {
    itemKey: `a${n}`,
    title: `Title ${n}`,
    artist: `Artist ${n}`,
    label: null,
    url: `https://artist${n}.bandcamp.com/album/x`,
    coverUrl: null,
    addedAt: n * 1000,
    tagIds,
    crateMateOwners: 0,
    otherOwners: null,
    card: null,
    ...extra,
  };
}

const SYNCED: SyncStatus = {
  state: 'known',
  username: 'me',
  owned: 0,
  wishlisted: 0,
  followed: 0,
  syncedAt: 1,
  activity: { state: 'idle' },
};

/** Answers the messages the tab sends, like the worker would. */
function answer(message: { type: string; payload: Record<string, unknown> }): unknown {
  switch (message.type) {
    case 'listItems':
      return { wishlist: items, collection, hidden, giftsGiven: gifts }[
        message.payload.source as string
      ];
    case 'listTags':
      return TAGS;
    case 'getSyncStatus':
      return status;
    case 'assignItemTag':
      assigned.push(message.payload);
      return 1;
    case 'reorderCollection':
      reorders.push(message.payload);
      return { status: 'done' };
    case 'listStacks':
      return [];
    case 'createStack':
      stackEdits.push(message);
      return { id: 5, name: 'Artist 3', kind: 'own' };
    case 'openTagStack':
      stackEdits.push(message);
      return { id: 6, name: 'techno', kind: 'tag', tagId: message.payload.tagId };
    case 'readStack':
      return null;
    case 'editCollectionNote':
      notes.push(message.payload);
      return { status: 'done' };
    case 'getCollectors':
      return {
        reviews: [{ fanId: 8, username: 'ana', name: 'Ana', imageId: null, why: 'So good' }],
        thumbs: [{ fanId: 9, username: 'bo', name: 'Bo', imageId: null, why: null }],
        more: false,
      };
    case 'setCollectionHidden':
      hides.push(message.payload);
      return hideAnswer;
    default:
      throw new Error(`not faked: ${message.type}`);
  }
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  items = [wish(3, [1, 2]), wish(2, [1]), wish(1, [])];
  status = SYNCED;
  collection = [];
  hidden = [];
  gifts = [];
  stored = {};
  assigned.length = 0;
  reorders.length = 0;
  stackEdits.length = 0;
  hides.length = 0;
  notes.length = 0;
  hideAnswer = { status: 'done' };
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string) => (key in stored ? { [key]: stored[key] } : {}),
        set: async (values: Record<string, unknown>) => void Object.assign(stored, values),
      },
      onChanged: { addListener: () => {}, removeListener: () => {} },
    },
    runtime: {
      onMessage: { addListener: () => {}, removeListener: () => {} },
      sendMessage: async (message: { type: string; payload: Record<string, unknown> }) => {
        try {
          return { ok: true, data: answer(message) };
        } catch (error) {
          return { ok: false, error: String(error) };
        }
      },
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Your own fan page, logged in, with the wishlist tab closed as it loads. */
function fanPage(): Document {
  const page = new DOMParser().parseFromString(fixtureText('me-fan-page.html'), 'text/html');
  document.head.innerHTML = page.head.innerHTML;
  document.body.innerHTML = page.body.innerHTML;
  return document;
}

async function settle(): Promise<void> {
  await act(async () => {
    await flushObservers();
    await flushObservers();
  });
}

const grid = (doc: Document) => doc.getElementById('wishlist-grid') as HTMLElement;
const root = (doc: Document) => doc.querySelector('#wishlist-items crater-wishlist')?.shadowRoot;
const collectionRoot = (doc: Document) =>
  doc.querySelector('#collection-items crater-collection')?.shadowRoot;
const cards = (doc: Document) => [...(root(doc)?.querySelectorAll('li.dh-card') ?? [])];
const buttonNamed = (doc: Document, text: string) =>
  [...(root(doc)?.querySelectorAll('button') ?? [])].find(
    (button) => button.textContent === text,
  ) as HTMLButtonElement | undefined;

/** Waits out one sync-status poll (every second) and what it triggers. */
async function nextPoll(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1050));
  });
  await settle();
}

/** A first sync on `step`, with `wishlisted` items in the wishlist so far. */
function syncing(step: SyncStep, wishlisted: number): SyncStatus {
  return {
    state: 'known',
    username: 'me',
    owned: 0,
    followed: 0,
    wishlisted,
    syncedAt: null,
    activity: {
      state: 'syncing',
      mode: 'full',
      step,
      itemsFetched: wishlisted,
      followingFetched: 0,
      steps: [],
      collectionFetched: 0,
      purchasesFetched: 0,
    },
  };
}

async function openTab(doc: Document): Promise<void> {
  await act(async () => mountItemList(doc, WISHLIST));
  grid(doc).classList.add('active');
  await settle();
}

describe('the wishlist tab', () => {
  it('leaves the tab alone until it opens', async () => {
    const doc = fanPage();
    await act(async () => mountItemList(doc, WISHLIST));
    await settle();
    expect(root(doc)).toBeUndefined();
  });

  it('takes over Bandcamp’s list and shows every release with its tags', async () => {
    const doc = fanPage();
    await openTab(doc);

    expect(doc.getElementById('wishlist-items')?.classList).toContain('crater-wishlist-taken');
    // Ours is the only search: Bandcamp's covers just its hidden pages.
    const search = doc.getElementById('wishlist-search') as HTMLElement;
    expect(getComputedStyle(search).display).toBe('none');
    expect(cards(doc).map((row) => row.querySelector('.dh-card__title')?.textContent)).toEqual([
      'Title 3',
      'Title 2',
      'Title 1',
    ]);
    const chips = [...(cards(doc)[0]?.querySelectorAll('.dh-tag-editor .dh-chip') ?? [])];
    expect(chips.map((chip) => chip.textContent)).toEqual(['dub', 'techno']);
  });

  it('filters by tag, then clears a search that matches nothing', async () => {
    const doc = fanPage();
    await openTab(doc);

    const techno = [...(root(doc)?.querySelectorAll('button[aria-pressed]') ?? [])].find(
      (button) => button.textContent === 'techno' && button.closest('.dh-tag-bar__tags'),
    ) as HTMLButtonElement | undefined;
    await act(async () => techno?.click());
    expect(cards(doc)).toHaveLength(1);
    expect(root(doc)?.textContent).toContain('Showing 1 of 3');

    const search = root(doc)?.querySelector('input[type="search"]') as HTMLInputElement;
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setValue?.call(search, 'no such release');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(cards(doc)).toHaveLength(0);
    expect(root(doc)?.textContent).toContain('No releases match these filters');
    await act(async () => buttonNamed(doc, 'Clear filters')?.click());
    expect(cards(doc)).toHaveLength(3);
  });

  it('shows the bulk bar for checked releases', async () => {
    const doc = fanPage();
    await openTab(doc);

    const boxes = cards(doc).map(
      (row) => row.querySelector('button[role="checkbox"]') as HTMLButtonElement,
    );
    await act(async () => boxes[0]?.click());
    await act(async () => boxes[1]?.click());

    expect(root(doc)?.querySelector('.dh-bulk-bar')?.textContent).toContain('2 selected');
  });

  it('adds the checked releases to a new stack and opens the Stack sidebar', async () => {
    const doc = fanPage();
    await openTab(doc);
    const box = cards(doc)[0]?.querySelector('button[role="checkbox"]') as HTMLButtonElement;
    await act(async () => box.click());
    const trigger = buttonNamed(doc, 'Add to stack ▾');
    await act(async () => {
      trigger?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    const items = [...(root(doc)?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    // New stack is an action below a divider, not one of the stacks.
    expect(
      root(doc)?.querySelector('[role="separator"] + .dh-menu__item--create')?.textContent,
    ).toBe('New stack…');
    await act(async () => items.find((item) => item.textContent === 'New stack…')?.click());
    expect(stackEdits).toEqual([{ type: 'createStack', payload: { itemKeys: ['a3'] } }]);
    expect(stored).toMatchObject({ activeStack: 5, profileSidebarOpen: true });
  });

  it('opens a single filtered tag as a stack', async () => {
    const doc = fanPage();
    await openTab(doc);
    expect(buttonNamed(doc, 'Open as stack')).toBeUndefined();
    const techno = [...(root(doc)?.querySelectorAll('button[aria-pressed]') ?? [])].find(
      (button) => button.textContent === 'techno' && button.closest('.dh-tag-bar__tags'),
    ) as HTMLButtonElement | undefined;
    await act(async () => techno?.click());
    await act(async () => buttonNamed(doc, 'Open as stack')?.click());
    expect(stackEdits).toEqual([{ type: 'openTagStack', payload: { tagId: 2 } }]);
    expect(stored).toMatchObject({ activeStack: 6, profileSidebarOpen: true });
  });

  it('plays the open preview in the page’s player, not under its card', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    const host = document.createElement('div');
    const player = createRoot(host);
    await act(async () => player.render(<PlayerHost />));
    const doc = fanPage();
    await openTab(doc);

    const cover = cards(doc)[1]?.querySelector('.dh-playable-cover') as HTMLButtonElement;
    await act(async () => cover.click());

    const docked = host.querySelector('.dh-now-playing');
    expect(docked?.textContent).toContain('Artist 2 – Title 2');
    expect(cards(doc)[1]?.querySelector('.dh-player')).toBeNull();

    const stop = docked?.querySelector('button[aria-label="Close player"]') as HTMLButtonElement;
    await act(async () => stop.click());
    expect(host.querySelector('.dh-now-playing')).toBeNull();
    act(() => player.unmount());
    playerStore.stop();
  });

  it('untags a release from its chip', async () => {
    const doc = fanPage();
    await openTab(doc);

    const remove = cards(doc)[1]?.querySelector(
      '.dh-tag-editor .dh-chip button',
    ) as HTMLButtonElement | null;
    await act(async () => remove?.click());
    await settle();

    expect(assigned).toEqual([{ tagId: 1, itemKeys: ['a2'], action: 'remove' }]);
  });

  it('says so when a synced wishlist is empty, and hides Bandcamp’s list', async () => {
    items = [];
    const doc = fanPage();
    await openTab(doc);
    await settle();

    expect(root(doc)?.textContent).toContain('Your wishlist is empty');
    expect(doc.getElementById('wishlist-items')?.classList).toContain('crater-wishlist-taken');
  });

  it('shows the wishlist while it syncs, and adds pages as they arrive', async () => {
    items = [];
    status = syncing('wishlist', 0);
    const doc = fanPage();
    await openTab(doc);
    expect(root(doc)?.textContent).toContain('Syncing your collection and wishlist');

    items = [wish(2, []), wish(1, [])];
    status = syncing('wishlist', 2);
    await nextPoll();
    expect(cards(doc)).toHaveLength(2);
    expect(root(doc)?.textContent).toContain('Still syncing your wishlist: 2 releases so far');
    expect(doc.getElementById('wishlist-items')?.classList).toContain('crater-wishlist-taken');

    items = [wish(3, []), ...items];
    status = syncing('wishlist', 3);
    await nextPoll();
    expect(cards(doc)).toHaveLength(3);

    // On to the collection: the wishlist is complete.
    status = syncing('collection', 3);
    await nextPoll();
    expect(root(doc)?.textContent).not.toContain('Still syncing');
  });

  it('shows a changed card after the list reloads', async () => {
    const doc = fanPage();
    await openTab(doc);

    items = items.map((item) => (item.itemKey === 'a2' ? { ...item, tagIds: [] } : item));
    await act(async () => notifyFollowingChanged());
    await settle();

    expect(cards(doc)[1]?.querySelectorAll('.dh-tag-editor .dh-chip')).toHaveLength(0);
    expect(cards(doc)[0]?.querySelectorAll('.dh-tag-editor .dh-chip')).toHaveLength(2);
  });

  // Renders 240 cards in jsdom: ~2 s locally, past the 5 s default on CI runners.
  it('has no move handles: Bandcamp keeps the wishlist newest first', async () => {
    const doc = fanPage();
    await openTab(doc);

    expect(cards(doc)).toHaveLength(3);
    expect(root(doc)?.querySelector('.dh-drag-handle')).toBeNull();
  });

  it('renders a long wishlist a page at a time', async () => {
    items = Array.from({ length: 300 }, (_, n) => wish(300 - n, []));
    const doc = fanPage();
    await openTab(doc);

    expect(cards(doc)).toHaveLength(120);
    const more = [...(root(doc)?.querySelectorAll('button') ?? [])].find((button) =>
      button.textContent?.startsWith('Show more'),
    );
    expect(more?.textContent).toBe('Show more (180 left)');
    await act(async () => more?.click());
    expect(cards(doc)).toHaveLength(240);
  }, 20_000);
});

describe('the collection tab', () => {
  const colCards = (doc: Document) => [
    ...(collectionRoot(doc)?.querySelectorAll('li.dh-card') ?? []),
  ];

  it('is taken over at once, since Bandcamp opens it first, and hides both of its lists', async () => {
    collection = [wish(2, []), wish(1, [])];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    expect(colCards(doc)).toHaveLength(2);
    expect(doc.getElementById('collection-items')?.classList).toContain('crater-collection-taken');
    const native = doc.querySelectorAll(
      '#collection-items > ol.collection-grid, #collection-items > .expand-container',
    );
    expect(native.length).toBeGreaterThan(1);
    for (const element of native) expect(getComputedStyle(element).display).toBe('none');
    expect(
      collectionRoot(doc)?.querySelector('[aria-label="Crater: your collection"]'),
    ).not.toBeNull();
  });

  it('says bought on its cards', async () => {
    collection = [wish(1, [], { label: 'Hessle' })];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    expect(colCards(doc)[0]?.textContent).toContain('bought 1 Jan 1970');
  });

  it('shows Bandcamp’s collection again when your sync has not finished', async () => {
    collection = [];
    status = syncing('collection', 0);
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    expect(collectionRoot(doc)?.textContent).toContain('Syncing your collection and wishlist');
    expect(doc.getElementById('collection-items')?.classList).not.toContain(
      'crater-collection-taken',
    );
  });

  const handles = (doc: Document) => [
    ...(collectionRoot(doc)?.querySelectorAll<HTMLButtonElement>('.dh-drag-handle') ?? []),
  ];
  const order = (doc: Document) =>
    colCards(doc).map((card) => card.querySelector('.dh-card__title')?.textContent);
  const press = (target: HTMLElement, key: string) =>
    act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    });

  it('moves a release from the keyboard and saves the order 3 s after the drop', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      collection = [wish(3, []), wish(2, []), wish(1, [])];
      const doc = fanPage();
      await act(async () => mountItemList(doc, COLLECTION));
      await settle();

      const handle = handles(doc)[0] as HTMLButtonElement;
      expect(handle.getAttribute('aria-label')).toBe('Move Artist 3 – Title 3');
      await press(handle, ' ');
      expect(collectionRoot(doc)?.textContent).toContain('Picked up Artist 3 – Title 3');
      await press(handle, 'ArrowRight');
      await press(handle, ' ');

      expect(order(doc)).toEqual(['Title 2', 'Title 3', 'Title 1']);
      expect(collectionRoot(doc)?.textContent).toContain('Saving collection order…');
      expect(reorders).toEqual([]);

      collection = [wish(2, []), wish(3, []), wish(1, [])];
      await act(async () => vi.advanceTimersByTime(3000));
      await settle();

      expect(reorders).toEqual([{ itemKeys: ['a2', 'a3', 'a1'] }]);
      expect(order(doc)).toEqual(['Title 2', 'Title 3', 'Title 1']);
      expect(collectionRoot(doc)?.textContent).not.toContain('Saving collection order…');
    } finally {
      vi.useRealTimers();
    }
  });

  it('puts a release back on Escape', async () => {
    collection = [wish(3, []), wish(2, []), wish(1, [])];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    const handle = handles(doc)[0] as HTMLButtonElement;
    await press(handle, 'Enter');
    await press(handle, 'End');
    expect(order(doc)).toEqual(['Title 2', 'Title 1', 'Title 3']);
    await press(handle, 'Escape');

    expect(order(doc)).toEqual(['Title 3', 'Title 2', 'Title 1']);
    expect(collectionRoot(doc)?.textContent).not.toContain('Saving collection order…');
  });

  it('has no move handles while a filter hides part of the list', async () => {
    collection = [wish(2, []), wish(1, [])];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();
    expect(handles(doc)).toHaveLength(2);

    const search = collectionRoot(doc)?.querySelector('input[type="search"]') as HTMLInputElement;
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setValue?.call(search, 'Title 1');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(colCards(doc)).toHaveLength(1);
    expect(handles(doc)).toHaveLength(0);
  });

  const subTabs = (doc: Document) =>
    [...(collectionRoot(doc)?.querySelectorAll('[role="tab"]') ?? [])].map(
      (tab) => tab.textContent,
    );
  const openSubTab = (doc: Document, name: string) =>
    act(async () => {
      const tab = [...(collectionRoot(doc)?.querySelectorAll('[role="tab"]') ?? [])].find((each) =>
        each.textContent?.startsWith(name),
      );
      // Radix tabs switch on mouse down.
      tab?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    });
  const hideButtons = (doc: Document) => [
    ...(collectionRoot(doc)?.querySelectorAll<HTMLButtonElement>('.dh-card__actions button') ?? []),
  ];

  it('hides a release from your collection, and puts it back when Bandcamp refuses', async () => {
    collection = [wish(2, []), wish(1, [])];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    const [first] = hideButtons(doc);
    expect(first?.getAttribute('aria-label')).toBe('Hide Artist 2 – Title 2 from your collection');
    hideAnswer = { status: 'signed-out' };
    await act(async () => first?.click());
    await settle();

    expect(hides).toEqual([{ itemKey: 'a2', hidden: true }]);
    expect(order(doc)).toEqual(['Title 2', 'Title 1']);
    expect(collectionRoot(doc)?.textContent).toContain('Check you’re logged in');

    hideAnswer = { status: 'done' };
    collection = [wish(1, [])];
    hidden = [wish(2, [])];
    await act(async () => hideButtons(doc)[0]?.click());
    await settle();

    expect(order(doc)).toEqual(['Title 1']);
    expect(subTabs(doc)).toEqual(['visible 1', 'hidden items 1', 'gifts given 0']);
  });

  it('moves a hidden card and both counts before Bandcamp answers', async () => {
    collection = [wish(2, []), wish(1, [])];
    let answerHide: (value: unknown) => void = () => {};
    hideAnswer = new Promise((resolve) => {
      answerHide = resolve;
    });
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    await act(async () => hideButtons(doc)[0]?.click());

    expect(order(doc)).toEqual(['Title 1']);
    expect(subTabs(doc)).toEqual(['visible 1', 'hidden items 1', 'gifts given 0']);
    await act(async () => answerHide({ status: 'done' }));
  });

  it('unhides from the hidden items tab', async () => {
    collection = [wish(1, [])];
    hidden = [wish(2, [])];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    await openSubTab(doc, 'hidden items');
    const [unhide] = hideButtons(doc);
    expect(unhide?.textContent).toBe('unhide album');
    await act(async () => unhide?.click());
    await settle();

    expect(hides).toEqual([{ itemKey: 'a2', hidden: false }]);
    expect(subTabs(doc)).toEqual(['visible 2', 'hidden items 0', 'gifts given 0']);
  });

  it('edits your note and favourite track, and opens who else has it', async () => {
    collection = [
      wish(5, [], {
        otherOwners: 2,
        card: {
          why: null,
          featuredTrack: { id: 1, title: 'One' },
          favoriteIsCustom: false,
          tracks: [
            { id: 1, title: 'One' },
            { id: 2, title: 'Two' },
          ],
          downloadUrl: 'https://bandcamp.com/download?x',
          isPrivate: false,
          gift: null,
        },
      }),
    ];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();
    const shadow = collectionRoot(doc);
    const button = (text: string) =>
      [...(shadow?.querySelectorAll('button') ?? [])].find((each) => each.textContent === text);

    expect(shadow?.textContent).toContain('featured track: One');
    expect(shadow?.querySelector('a[aria-label="Download Artist 5 – Title 5"]')).not.toBeNull();

    await act(async () => button('Why do you love this album?')?.click());
    const field = shadow?.querySelector('textarea') as HTMLTextAreaElement;
    const select = shadow?.querySelector('select') as HTMLSelectElement;
    expect(button('Save')?.disabled).toBe(true);
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      setValue?.call(field, 'Late nights');
      field.dispatchEvent(new Event('input', { bubbles: true }));
      select.value = '2';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => button('Save')?.click());
    await settle();

    expect(notes).toEqual([{ itemKey: 'a5', note: { why: 'Late nights', favoriteTrackId: 2 } }]);
    expect(shadow?.textContent).toContain('Late nights');
    expect(shadow?.textContent).toContain('favorite track: Two');

    await act(async () => button('2 other collections')?.click());
    await settle();
    expect(shadow?.textContent).toContain('So good');
    expect(shadow?.textContent).toContain('Bo');
  });

  it('lists gifts you gave, with who got them and no hide', async () => {
    gifts = [
      wish(4, [], {
        card: {
          why: null,
          featuredTrack: null,
          favoriteIsCustom: false,
          tracks: [],
          downloadUrl: null,
          isPrivate: false,
          gift: { id: 9, to: 'joao' },
        },
      }),
    ];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    await openSubTab(doc, 'gifts given');

    expect(order(doc)).toEqual(['Title 4']);
    expect(collectionRoot(doc)?.textContent).toContain('gift to joao');
    expect(collectionRoot(doc)?.textContent).toContain('given 1 Jan 1970');
    expect(hideButtons(doc)).toEqual([]);
  });

  it('hides Bandcamp’s own hidden items and gifts given while ours stand in', async () => {
    collection = [wish(1, [])];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    const css = doc.getElementById('crater-collection')?.textContent ?? '';
    for (const selector of ['.show-hidden', '.show-gifts', '#hidden-items-container']) {
      expect(css).toContain(selector);
    }
  });

  it('has no hide on wishlist cards', async () => {
    const doc = fanPage();
    await openTab(doc);

    expect(cards(doc)).toHaveLength(3);
    expect(root(doc)?.querySelector('.dh-card__actions')).toBeNull();
  });

  it('says the collection is empty once synced', async () => {
    collection = [];
    const doc = fanPage();
    await act(async () => mountItemList(doc, COLLECTION));
    await settle();

    expect(collectionRoot(doc)?.textContent).toContain('Your collection is empty');
  });
});
