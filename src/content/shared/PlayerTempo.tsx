import { bpmStore, useBpm } from '../../hooks/bpmStore';
import { tempoStore, useTempo } from '../../hooks/tempoStore';
import { setPercent, setRange } from '../../shared/tempo';
import { TempoButton, type TempoControlProps, TempoStrip, TrackBpm } from '../../ui';

const CHANGES: Omit<TempoControlProps, 'tempo'> = {
  onPercentChange: (percent) => tempoStore.update((tempo) => setPercent(tempo, percent)),
  onRangeChange: (range) => tempoStore.update((tempo) => setRange(tempo, range)),
  onKeyLockChange: (keyLock) => tempoStore.update((tempo) => ({ ...tempo, keyLock })),
};

/** The players' shared tempo (decisions §71), all in one line. */
export const PlayerTempoStrip = () => (
  <TempoStrip tempo={useTempo()} bpm={<PlayerBpm />} {...CHANGES} />
);

/** The same behind a small button, for a narrow player. */
export const PlayerTempoButton = () => (
  <>
    <PlayerBpm />
    <TempoButton tempo={useTempo()} {...CHANGES} />
  </>
);

/** The playing track's BPM at that tempo (decisions §72). */
const PlayerBpm = () => (
  <TrackBpm view={useBpm()} percent={useTempo().percent} onDetect={bpmStore.ask} />
);
