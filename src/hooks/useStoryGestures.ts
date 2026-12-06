import { type PointerEvent, type MouseEvent, useRef } from 'react';

const HOLD_MS = 250;
const SWIPE_PX = 40;

/**
 * Hold to pause and swipe to move, on top of the tap zones' own clicks. A hold or a swipe
 * swallows the click that follows it, so it doesn't also move a slide.
 */
export function useStoryGestures({
  paused,
  onPause,
  onNext,
  onPrev,
}: {
  paused: boolean;
  onPause: (paused: boolean) => void;
  onNext: () => void;
  onPrev: () => void;
}) {
  const gesture = useRef<{ x: number; y: number; held: boolean; timer: number } | null>(null);
  const swallow = useRef(false);

  const end = (e: PointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    clearTimeout(g.timer);
    const dx = e.clientX - g.x;
    if (g.held) {
      onPause(false);
      swallow.current = true;
    } else if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - g.y)) {
      if (dx < 0) onNext();
      else onPrev();
      swallow.current = true;
    }
  };

  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      const g = { x: e.clientX, y: e.clientY, held: false, timer: 0 };
      // A story already paused by the button stays paused; holding only pauses a playing one.
      if (!paused)
        g.timer = window.setTimeout(() => {
          g.held = true;
          onPause(true);
        }, HOLD_MS);
      gesture.current = g;
      swallow.current = false;
    },
    onPointerUp: end,
    onPointerCancel: end,
    onClickCapture: (e: MouseEvent) => {
      if (!swallow.current) return;
      swallow.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
