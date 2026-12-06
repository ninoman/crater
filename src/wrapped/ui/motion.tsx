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

/** Entrances run this much slower than their written times; `--wr-tempo` in the tokens matches. */
export const TEMPO = 1.35;
const COUNT_MS = 1400 * TEMPO;
// Ease-in-out: a gentle start, so the first frames don't leap past the small numbers (round 10).
const easeInOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);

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
      const p = Math.min(1, Math.max(0, (elapsed.current - delayMs * TEMPO) / COUNT_MS));
      setShown(p < 1 ? Math.round(value * easeInOut(p)) : value);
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
