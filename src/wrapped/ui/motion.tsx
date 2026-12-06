import { type CSSProperties, createContext, useContext, useEffect, useRef, useState } from 'react';

export interface SlideMotion {
  paused: boolean;
  /** The slide's final frame: what reduced motion shows and what an export draws. */
  still: boolean;
}

export const SlideMotionContext = createContext<SlideMotion>({ paused: false, still: false });

export const useSlideMotion = () => useContext(SlideMotionContext);

/** Entrance delay for `.wr-rise` and friends, read by the CSS as `--d` (ms); `--i` places an item in a stack. */
export const delay = (ms: number, i?: number) => ({ '--d': ms, '--i': i }) as CSSProperties;

const COUNT_MS = 1400;
const easeOut = (p: number) => 1 - 2 ** (-10 * p);

/**
 * A number that counts up from 0 after `delayMs`, pausing with the story. Screen readers get the
 * final value only.
 */
export function CountUp({
  value,
  format,
  delayMs = 400,
}: {
  value: number;
  format: (n: number) => string;
  delayMs?: number;
}) {
  const { paused, still } = useSlideMotion();
  const [shown, setShown] = useState(still ? value : 0);
  const elapsed = useRef(0);
  useEffect(() => {
    if (still) {
      setShown(value);
      return;
    }
    if (paused) return;
    let last = performance.now();
    let frame = 0;
    const step = (now: number) => {
      elapsed.current += now - last;
      last = now;
      const p = Math.min(1, Math.max(0, (elapsed.current - delayMs) / COUNT_MS));
      setShown(p < 1 ? Math.round(value * easeOut(p)) : value);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, paused, still, delayMs]);
  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="dh-visually-hidden">{format(value)}</span>
    </>
  );
}
