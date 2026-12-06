import { describe, expect, it } from 'vitest';
import { isLast, startStory, storyReducer } from './story';

describe('storyReducer', () => {
  it('moves between slides and stops at both ends', () => {
    let s = startStory(3);
    s = storyReducer(s, { type: 'prev' });
    expect(s.index).toBe(0);
    s = storyReducer(storyReducer(storyReducer(s, { type: 'next' }), { type: 'next' }), {
      type: 'next',
    });
    expect(s.index).toBe(2);
    expect(isLast(s)).toBe(true);
  });

  it('keeps the same state when pause does not change', () => {
    const s = startStory(2);
    expect(storyReducer(s, { type: 'pause', paused: false })).toBe(s);
    expect(storyReducer(s, { type: 'pause', paused: true }).paused).toBe(true);
  });

  it('replays from the start, playing, with a new run', () => {
    const s = { ...startStory(4), index: 3, paused: true };
    expect(storyReducer(s, { type: 'replay' })).toEqual({
      count: 4,
      index: 0,
      paused: false,
      run: 1,
    });
  });
});
