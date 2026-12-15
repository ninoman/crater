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
const ready = (trackCount: number): AudioPlayerState => ({
  kind: 'ready',
  title: 'T',
  trackIndex: 0,
  trackCount,
  playing: false,
  position: 0,
  duration: 10,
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
