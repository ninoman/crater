import { useEffect, useReducer, useRef } from 'react';
import { startStory, storyReducer } from '../wrapped/story';

const isControl = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest('button, a, input, select, textarea') !== null;

/**
 * The story player's state plus its page-wide inputs: arrow keys, Space to pause, Esc to close the
 * tab, and a pause while the tab is hidden that lifts when it comes back.
 */
export function useStory(count: number) {
  const [state, dispatch] = useReducer(storyReducer, count, startStory);
  const pausedRef = useRef(state.paused);
  pausedRef.current = state.paused;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') dispatch({ type: 'next' });
      else if (e.key === 'ArrowLeft') dispatch({ type: 'prev' });
      else if (e.key === 'Escape') window.close();
      else if (e.key === ' ' && !isControl(e.target)) {
        e.preventDefault();
        dispatch({ type: 'pause', paused: !pausedRef.current });
      }
    };
    let resumeOnShow = false;
    const onVisibility = () => {
      if (document.hidden) {
        resumeOnShow = !pausedRef.current;
        dispatch({ type: 'pause', paused: true });
      } else if (resumeOnShow) dispatch({ type: 'pause', paused: false });
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return { state, dispatch };
}
