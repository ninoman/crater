// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AudioPlayer, type AudioPlayerState } from './AudioPlayer';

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

function render(state: AudioPlayerState, album: boolean) {
  act(() =>
    root.render(
      <AudioPlayer
        state={state}
        album={album}
        label="A – B"
        onToggle={vi.fn()}
        onSeek={vi.fn()}
        onPreviousTrack={vi.fn()}
        onNextTrack={vi.fn()}
      />,
    ),
  );
}

const button = (name: string) =>
  container.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`);
const ready = (trackCount: number, titleHref?: string): AudioPlayerState => ({
  kind: 'ready',
  title: 'T',
  titleHref,
  trackIndex: 0,
  trackCount,
  playing: false,
  position: 0,
  duration: 10,
});

it('links the title to the track page in a new tab, or shows plain text without one', () => {
  render(ready(2, 'https://a.bandcamp.com/track/t'), true);
  const link = container.querySelector<HTMLAnchorElement>('a.dh-player__title');
  expect(link?.href).toBe('https://a.bandcamp.com/track/t');
  expect(link?.target).toBe('_blank');
  render(ready(2), true);
  expect(container.querySelector('a.dh-player__title')).toBeNull();
  expect(container.querySelector('span.dh-player__title')?.textContent).toBe('T');
});

it('reserves disabled previous / next for an album while it loads', () => {
  render({ kind: 'loading' }, true);
  expect(button('Previous track')?.disabled).toBe(true);
  expect(button('Next track')?.disabled).toBe(true);
});

it('never shows previous / next for a single track', () => {
  render({ kind: 'loading' }, false);
  expect(button('Previous track')).toBeNull();
  render(ready(1), false);
  expect(button('Next track')).toBeNull();
});

it('enables next and shows the count once an album is ready', () => {
  render(ready(3), true);
  expect(button('Next track')?.disabled).toBe(false);
  expect(container.textContent).toContain('1 / 3');
});
