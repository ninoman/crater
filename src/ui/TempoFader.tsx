import { type CSSProperties, type Ref, useRef } from 'react';
import { faderStep, formatTempo, type Tempo } from '../shared/tempo';

export interface TempoFaderProps {
  tempo: Tempo;
  onChange: (percent: number) => void;
  ref?: Ref<HTMLInputElement>;
}

/** How close to the middle a drag snaps to 0, as a share of the range. */
const SNAP = 0.02;

/** A fader with normal speed in the middle, filled from there. Double-click resets it. */
export function TempoFader({ tempo: { percent, range }, onChange, ref }: TempoFaderProps) {
  // Arrow keys must be able to step through the values a drag snaps over.
  const dragging = useRef(false);
  const place = 50 + (percent / range) * 50;
  return (
    <span className="dh-tempo-fader">
      <input
        ref={ref}
        type="range"
        className="dh-tempo-fader__input"
        aria-label="Tempo"
        aria-valuetext={formatTempo(percent)}
        min={-range}
        max={range}
        step={faderStep(range)}
        value={percent}
        style={
          {
            '--dh-tempo-from': `${Math.min(50, place)}%`,
            '--dh-tempo-to': `${Math.max(50, place)}%`,
          } as CSSProperties
        }
        onPointerDown={() => {
          dragging.current = true;
        }}
        onKeyDown={() => {
          dragging.current = false;
        }}
        onChange={(event) => {
          const next = Number(event.currentTarget.value);
          onChange(dragging.current && Math.abs(next) < range * SNAP ? 0 : next);
        }}
        onDoubleClick={() => onChange(0)}
      />
    </span>
  );
}
