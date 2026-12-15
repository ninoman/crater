// @vitest-environment jsdom
// The sidebar's Track and Artist rows against a fake worker: tags where the release is in one of
// your lists and the account is followed, otherwise the hint and the button that would change it.
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureText } from '../../../tests/fixtures';
import type { ReleasePageItem } from '../../bandcamp';
import type { ItemTags } from '../../shared/itemList';
import { mountShadow } from '../shared/mountShadow';
import { ReleasePageTags } from './ReleasePageTags';

let itemTags: ItemTags | null;
let followTags: number[] | null;
let unmount: () => void;

const ITEM: ReleasePageItem = {
  itemKey: 't3149089081',
  albumKey: null,
  bandId: 2009518365,
  artist: 'Floating Points',
  title: 'Promises',
  url: 'https://floatingpoints.bandcamp.com/track/promises',
  artId: null,
  tags: [],
  compilation: false,
  releaseDate: null,
};

function answer(type: string): unknown {
  switch (type) {
    case 'listTags':
      return [{ id: 1, name: 'dub', nameKey: 'dub' }];
    case 'getItemTags':
      return itemTags;
    case 'getFollowTags':
      return followTags;
    default:
      throw new Error(`not faked: ${type}`);
  }
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const page = new DOMParser()
    .parseFromString(fixtureText('page-actions.html'), 'text/html')
    .getElementById('release');
  document.body.innerHTML = page?.innerHTML ?? '';
  itemTags = null;
  followTags = null;
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: async ({ type }: { type: string }) => ({ ok: true, data: answer(type) }),
    },
  });
});

afterEach(async () => {
  await act(async () => unmount());
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

async function render(): Promise<ShadowRoot> {
  await act(async () => {
    unmount = mountShadow(
      document.body,
      <ReleasePageTags item={ITEM} accountName="Floating Points" />,
    );
  });
  await act(async () => {
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });
  const root = document.querySelector('crater-root')?.shadowRoot;
  if (!root) throw new Error('not mounted');
  return root;
}

const text = (root: ShadowRoot) => root.querySelector('.dh-release-tags')?.textContent ?? '';

describe('ReleasePageTags', () => {
  it('offers the heart, cart and Follow when neither can hold tags yet', async () => {
    const root = await render();
    expect(text(root)).toContain('Track');
    expect(text(root)).toContain('Wishlist or buy to tag');
    expect(text(root)).toContain('Follow to tag');
    expect(root.querySelector('[aria-label="Wishlist Floating Points – Promises"]')).toBeTruthy();
    expect(root.querySelector('[aria-label="Floating Points – Promises in cart"]')).toBeTruthy();
  });

  it('presses Bandcamp’s own heart and Follow', async () => {
    const root = await render();
    const clicked: string[] = [];
    // Our own buttons' clicks reach the page too, retargeted to the shadow host.
    document.addEventListener('click', (event) => {
      const target = event.target as Element;
      if (target.localName !== 'crater-root') clicked.push(target.id);
    });
    const buttons = [...root.querySelectorAll('button')];
    act(() => {
      buttons.find((b) => b.getAttribute('aria-label')?.startsWith('Wishlist'))?.click();
      buttons.find((b) => b.textContent === 'Follow')?.click();
    });
    expect(clicked).toEqual(['wishlist-msg', 'follow-unfollow']);
  });

  it('shows tags and a filled heart on a wishlisted release you can still buy', async () => {
    itemTags = { source: 'wishlist', tagIds: [1] };
    const root = await render();
    expect(text(root)).toContain('dub');
    expect(text(root)).not.toContain('Wishlist or buy to tag');
    const heart = root.querySelector('[aria-label="Wishlist Floating Points – Promises"]');
    expect(heart?.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows Owned instead of the heart and cart, and Following for an account you follow', async () => {
    itemTags = { source: 'collection', tagIds: [] };
    followTags = [1];
    const root = await render();
    expect(text(root)).toContain('Owned');
    expect(text(root)).toContain('Following');
    expect(text(root)).not.toContain('Follow to tag');
    expect(root.querySelector('[aria-label="Floating Points – Promises in cart"]')).toBeFalsy();
  });
});
