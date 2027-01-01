import { type Bpm, formatBpm } from '../shared/bpm';
import { Button } from './Button';

export interface TrackBpmProps {
  /** Null: nothing to show yet. */
  view: { state: 'unknown' } | { state: 'detecting' } | { state: 'known'; bpm: Bpm } | null;
  /** The tempo change the BPM is heard at, in percent. */
  percent: number;
  onDetect: () => void;
}

/** A track's BPM as small text, or the button that detects it. */
export function TrackBpm({ view, percent, onDetect }: TrackBpmProps) {
  return <span className="dh-track-bpm">{content()}</span>;

  function content() {
    if (!view) return null;
    if (view.state === 'unknown') {
      return (
        <Button
          variant="quiet"
          className="dh-track-bpm__ask"
          title="Detect BPM"
          aria-label="Detect BPM"
          onClick={onDetect}
        >
          BPM?
        </Button>
      );
    }
    if (view.state === 'detecting') return <span title="Detecting the BPM">… BPM</span>;
    if (view.bpm === null) return <span title="No clear beat found">– BPM</span>;
    return `${formatBpm(view.bpm, percent)} BPM`;
  }
}
