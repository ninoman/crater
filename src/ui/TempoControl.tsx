import * as RadixPopover from '@radix-ui/react-popover';
import { type ReactNode, useRef } from 'react';
import { formatTempo, TEMPO_RANGES, type Tempo, type TempoRange } from '../shared/tempo';
import { Button } from './Button';
import { cx } from './cx';
import { usePortalContainer } from './portal';
import { Segmented } from './Segmented';
import { TempoFader } from './TempoFader';
import { Tooltip } from './Tooltip';

export interface TempoControlProps {
  tempo: Tempo;
  onPercentChange: (percent: number) => void;
  onRangeChange: (range: TempoRange) => void;
  onKeyLockChange: (keyLock: boolean) => void;
}

const RANGE_OPTIONS = TEMPO_RANGES.map((range) => ({
  value: String(range),
  label: range === 100 ? 'Wide' : `±${range}`,
}));

/** Every part in one line, for a player with room to spare. */
export function TempoStrip({ bpm, ...props }: TempoControlProps & { bpm?: ReactNode }) {
  return (
    <div className="dh-tempo-strip">
      <span className="dh-tempo-label">Tempo</span>
      <TempoFader tempo={props.tempo} onChange={props.onPercentChange} />
      <ResetValue {...props} />
      {bpm}
      <RangeSwitch {...props} />
      <KeyLock {...props} />
    </div>
  );
}

/** For a narrow player: a button showing the tempo, which opens the parts in a panel. */
export function TempoButton(props: TempoControlProps) {
  const { tempo, onPercentChange } = props;
  const container = usePortalContainer();
  const fader = useRef<HTMLInputElement>(null);
  const value = formatTempo(tempo.percent);
  return (
    <RadixPopover.Root>
      <RadixPopover.Trigger asChild>
        <Button
          className={cx(
            'dh-tempo-value',
            'dh-tempo-button',
            tempo.percent !== 0 && 'dh-tempo-value--changed',
          )}
          aria-label={`Tempo ${value}`}
          title="Tempo (− and +)"
        >
          {value}
        </Button>
      </RadixPopover.Trigger>
      <RadixPopover.Portal container={container}>
        <RadixPopover.Content
          className="dh-tempo-panel"
          side="top"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          aria-label="Tempo"
          // Radix's own autofocus misreads focus inside a shadow root (see TagPicker).
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            fader.current?.focus({ preventScroll: true });
          }}
        >
          <div className="dh-tempo-panel__line">
            <span className="dh-tempo-panel__title">Tempo</span>
            <ResetValue {...props} />
          </div>
          <TempoFader ref={fader} tempo={tempo} onChange={onPercentChange} />
          <div className="dh-tempo-panel__line dh-tempo-label" aria-hidden="true">
            <span>−{tempo.range}%</span>
            <span>0</span>
            <span>+{tempo.range}%</span>
          </div>
          <RangeSwitch {...props} />
          <div className="dh-tempo-panel__line">
            <KeyLock {...props} />
            <Button className="dh-tempo-small" onClick={() => onPercentChange(0)}>
              Reset
            </Button>
          </div>
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

function ResetValue({ tempo, onPercentChange }: TempoControlProps) {
  const value = formatTempo(tempo.percent);
  return (
    <Tooltip content="Reset tempo (0)">
      <Button
        variant="ghost"
        className={cx('dh-tempo-value', tempo.percent !== 0 && 'dh-tempo-value--changed')}
        aria-label={`Tempo ${value}, reset`}
        aria-keyshortcuts="0"
        onClick={() => onPercentChange(0)}
      >
        {value}
      </Button>
    </Tooltip>
  );
}

function RangeSwitch({ tempo, onRangeChange }: TempoControlProps) {
  return (
    <Segmented
      label="Tempo range"
      options={RANGE_OPTIONS}
      value={String(tempo.range)}
      onChange={(value) => {
        const range = TEMPO_RANGES.find((known) => String(known) === value);
        if (range) onRangeChange(range);
      }}
    />
  );
}

function KeyLock({ tempo, onKeyLockChange }: TempoControlProps) {
  return (
    <Tooltip content="Keep the key when the tempo changes">
      <Button
        variant={tempo.keyLock ? 'primary' : 'secondary'}
        className="dh-tempo-small"
        aria-pressed={tempo.keyLock}
        onClick={() => onKeyLockChange(!tempo.keyLock)}
      >
        Key lock
      </Button>
    </Tooltip>
  );
}
