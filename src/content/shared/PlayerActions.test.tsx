// @vitest-environment jsdom
// The wishlist player's buttons (D41): the heart starts filled, the cart shows its state, and a
// collection's player (no hearts) has neither heart nor, via `shop`, any button at all.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PreviewTrack } from '../../bandcamp';
import type { CartLines } from '../../hooks/useCartLines';
import type { PreviewPlayerView } from '../../hooks/usePreviewPlayer';
import type { WishlistHearts } from '../../hooks/useWishlistHearts';
import { PlayerActions, type PlayingRelease } from './PlayerActions';

let container: HTMLElement;
let root: Root;

const release: PlayingRelease = {
  matchKey: 'a1',
  url: 'https://x.bandcamp.com/album/one',
  artist: 'X',
  title: 'One',
};
const track: PreviewTrack = { itemKey: 't9', title: 'Song', duration: 60, streamUrl: 'u' };
const ready = (trackCount: number): PreviewPlayerView => ({
  state: 'ready',
  track,
  trackIndex: 0,
  trackCount,
  playing: true,
  position: 0,
  duration: 60,
});
const hearts = (on: boolean, toggle = vi.fn()): WishlistHearts => ({
  heart: () => ({ on, status: 'idle' }),
  toggle,
  prompt: null,
  closePrompt: () => {},
});
const cart = (inCart: boolean, toggle = vi.fn()): CartLines => ({
  line: () => ({ inCart, status: 'idle' }),
  toggle,
});

function render(ui: React.ReactElement) {
  act(() => root.render(ui));
}
const button = (label: string) =>
  container.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`);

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

it('shows a filled heart and the in-cart state for a one-track release', () => {
  render(
    <PlayerActions
      view={ready(1)}
      release={release}
      hearts={hearts(true)}
      cart={cart(true)}
      forRelease
    />,
  );
  expect(button('Wishlist')?.getAttribute('aria-pressed')).toBe('true');
  expect(button('X – One')?.getAttribute('aria-pressed')).toBe('true');
});

it('sends the cart toggle for the playing track with the album page', () => {
  const toggle = vi.fn();
  render(
    <PlayerActions
      view={ready(3)}
      release={release}
      hearts={hearts(false)}
      cart={cart(false, toggle)}
      forRelease
    />,
  );
  act(() => button('X – Song')?.click());
  expect(toggle).toHaveBeenCalledWith('t9', release.url);
});

it('has no heart without hearts, but keeps the cart', () => {
  render(<PlayerActions view={ready(1)} release={release} cart={cart(false)} forRelease />);
  expect(button('Wishlist')).toBeNull();
  expect(button('X – One')).not.toBeNull();
});
