// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { startStory } from './story';
import { StoryPlayer } from './StoryPlayer';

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

it('stacks the controls beside the frame: Close, Mute, Pause, Save (maintainer, 2026-12-07)', () => {
  act(() =>
    root.render(
      <StoryPlayer
        label="Story"
        state={startStory(3)}
        dispatch={() => {}}
        reducedMotion
        tools={<button type="button" aria-label="Mute music" />}
        save={<button type="button" aria-label="Save this slide" />}
      >
        <p>Slide</p>
      </StoryPlayer>,
    ),
  );
  const rail = container.querySelector('.wr-tools');
  // Outside the frame, and in this order for the eye and for Tab alike.
  expect(rail?.closest('.wr-frame')).toBeNull();
  expect(
    [...(rail?.querySelectorAll('button') ?? [])].map((b) => b.getAttribute('aria-label')),
  ).toEqual(['Close', 'Mute music', 'Pause', 'Save this slide']);
});
