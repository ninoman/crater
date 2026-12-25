// The hearts on a list's rows and their player: add to or take off your Bandcamp wishlist, and
// open the tag picker on an add, as Bandcamp's own heart does (decisions §21). Optimistic: the
// heart and the picker show at once, and a refusal or failure undoes both.

import { useCallback, useState } from 'react';
import type { ItemKey, ReleaseInfo } from '../bandcamp';
import type { ListActionSource } from '../shared/listActionSource';
import { sendMessage } from '../shared/messages';
import { asksForTags, loadSettings } from '../shared/settings';
import type { WishlistHeart } from '../ui';
import { notifyFollowingChanged } from './followingChanges';
import { createSharedMap } from './sharedMap';

/** What a heart wishlists. */
export interface HeartTarget {
  /** The row it's on, which shows the tag picker. */
  rowKey: ItemKey;
  /** A page of the release, its album or one of its tracks, for the request's crumb. */
  url: string;
  release: Pick<ReleaseInfo, 'itemKey' | 'albumKey'>;
  /** "Artist – Title", for the picker's title. */
  name: string;
}

/** The tag picker an add opened, next to its heart. */
export interface WishlistPrompt {
  rowKey: ItemKey;
  itemKey: ItemKey;
  name: string;
  anchor: Element;
}

export interface WishlistHearts {
  /** By the item's key: a row's matchKey, or a track's key. */
  heart: (itemKey: ItemKey) => WishlistHeart;
  toggle: (target: HeartTarget, anchor: HTMLElement) => void;
  prompt: WishlistPrompt | null;
  closePrompt: () => void;
}

const OFF: WishlistHeart = { on: false, status: 'idle' };

/**
 * An add is saved locally before Bandcamp is asked, so the page's tag editors pick it up; a failed
 * add takes it out again, leaving any tags for a re-add (decisions §14). A removal is saved only
 * once Bandcamp confirms it.
 */
async function save(target: HeartTarget, wishlisted: boolean, source: ListActionSource) {
  if (wishlisted && (await sendMessage('markWishlisted', { release: target.release }))) {
    notifyFollowingChanged();
  }
  try {
    const { status } = await sendMessage('setWishlisted', {
      url: target.url,
      release: target.release,
      wishlisted,
      source,
    });
    if (status === 'done') return status;
    await undoAdd(target, wishlisted);
    return status;
  } catch (error) {
    await undoAdd(target, wishlisted);
    throw error;
  }
}

async function undoAdd(target: HeartTarget, wishlisted: boolean) {
  if (!wishlisted) return;
  await sendMessage('markUnwishlisted', { itemKey: target.release.itemKey });
  notifyFollowingChanged();
}

const ON: WishlistHeart = { on: true, status: 'idle' };

/** Each heart changed on this page, whoever changed it. */
export const useHearts = createSharedMap<ItemKey, WishlistHeart>();

/**
 * Hearts start off: lists leave out what's already in your wishlist. `wishlisted`: keys that
 * start filled, for the wishlist list itself. `source`: the list the hearts are on. `press`: makes
 * the change with a heart of Bandcamp's on the page, which is then watched and saved (§69).
 */
export function useWishlistHearts(
  source: ListActionSource,
  wishlisted?: ReadonlySet<ItemKey>,
  press?: (itemKey: ItemKey, wishlisted: boolean, anchor: HTMLElement) => boolean,
): WishlistHearts {
  const [hearts, setHeart] = useHearts();
  const [prompt, setPrompt] = useState<WishlistPrompt | null>(null);

  const heart = useCallback(
    (key: ItemKey) => hearts.get(key) ?? (wishlisted?.has(key) ? ON : OFF),
    [hearts, wishlisted],
  );

  const toggle = useCallback(
    (target: HeartTarget, anchor: HTMLElement) => {
      const key = target.release.itemKey;
      const { on, status } = heart(key);
      if (status === 'saving') return;
      const wishlisted = !on;
      if (press?.(key, wishlisted, anchor)) return;
      setHeart(key, { on: wishlisted, status: 'saving' });
      if (!wishlisted) setPrompt(null);
      const closeOwnPrompt = () =>
        setPrompt((current) => (current?.itemKey === key ? null : current));

      // Opens before the add is saved: the worker can be busy scoring for seconds.
      if (wishlisted) {
        void loadSettings().then((settings) => {
          if (!asksForTags(settings)) return;
          setPrompt({ rowKey: target.rowKey, itemKey: key, name: target.name, anchor });
        });
      }

      save(target, wishlisted, source).then(
        (result) => {
          if (result === 'done') {
            setHeart(key, { on: wishlisted, status: 'idle' });
            return;
          }
          closeOwnPrompt();
          setHeart(key, { on, status: result });
        },
        (error: unknown) => {
          console.warn('crater: could not change your wishlist', error);
          closeOwnPrompt();
          setHeart(key, { on, status: 'error' });
        },
      );
    },
    [heart, setHeart, source, press],
  );

  const closePrompt = useCallback(() => setPrompt(null), []);
  return { heart, toggle, prompt, closePrompt };
}
