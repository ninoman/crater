import { type CSSProperties, createContext, useContext, useEffect, useRef, useState } from 'react';

export interface SlideMotion {
  paused: boolean;
  /** The slide's final frame: what reduced motion shows and what an export draws. */
  still: boolean;
  /** Set by a video export (D46): the slide's time in ms, which JS motion shows instead of its own clock. */
  clockMs?: number;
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

/** What a count-up to `value` shows `elapsedMs` after its slide started. */
export function countUpAt(value: number, elapsedMs: number, delayMs: number): number {
  const p = Math.min(1, Math.max(0, (elapsedMs - delayMs * TEMPO) / COUNT_MS));
  return p < 1 ? Math.round(value * easeInOut(p)) : value;
}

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
  const { paused, still, clockMs } = useSlideMotion();
  const [own, setShown] = useState(still ? value : 0);
  const shown = clockMs === undefined ? own : countUpAt(value, clockMs, delayMs);
  const elapsed = useRef(0);
  useEffect(() => {
    if (still) {
      setShown(value);
      return;
    }
    if (paused || clockMs !== undefined) return;
    let last = performance.now();
    let frame = 0;
    const step = (now: number) => {
      elapsed.current += now - last;
      last = now;
      const next = countUpAt(value, elapsed.current, delayMs);
      setShown(next);
      if (next !== value) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, paused, still, delayMs, clockMs]);
  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="dh-visually-hidden">{format(value)}</span>
    </>
  );
}
