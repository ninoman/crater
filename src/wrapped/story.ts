// The story player's state, as a pure reducer. Time is not in here: each slide's progress bar
// is a CSS animation, and its end dispatches `next`, so pausing the CSS pauses everything.

export interface StoryState {
  count: number;
  index: number;
  /** Held, paused with the button or Space, or the tab is hidden. */
  paused: boolean;
  /** Bumped on Replay so slides remount and their entrances run again. */
  run: number;
}

export type StoryAction =
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'pause'; paused: boolean }
  | { type: 'replay' };

export const startStory = (count: number): StoryState => ({
  count,
  index: 0,
  paused: false,
  run: 0,
});

const clamp = (state: StoryState, index: number) => Math.max(0, Math.min(state.count - 1, index));

export function storyReducer(state: StoryState, action: StoryAction): StoryState {
  switch (action.type) {
    // Moving either way is a sign you want to watch again, so a paused story plays (maintainer,
    // 2026-12-06 for next, 2026-12-07 for prev).
    case 'next':
      return { ...state, index: clamp(state, state.index + 1), paused: false };
    case 'prev':
      return { ...state, index: clamp(state, state.index - 1), paused: false };
    case 'pause':
      return state.paused === action.paused ? state : { ...state, paused: action.paused };
    case 'replay':
      return { ...state, index: 0, paused: false, run: state.run + 1 };
  }
}

export const isLast = (state: StoryState) => state.index === state.count - 1;
