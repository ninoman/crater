// The players' tempo control (decisions §71). Pure.

/** How far the fader reaches each way, in percent. 100 is *Wide*. */
export const TEMPO_RANGES = [6, 10, 16, 100] as const;
export type TempoRange = (typeof TEMPO_RANGES)[number];

export interface Tempo {
  /** Change from normal speed, in percent: -100 stands still, 100 is double speed. */
  percent: number;
  range: TempoRange;
  /** Only the speed changes. Off, the pitch moves with it, as on vinyl. */
  keyLock: boolean;
}

export const DEFAULT_TEMPO: Tempo = { percent: 0, range: 10, keyLock: false };

/** What one press of the slower or faster key changes. */
const KEY_STEP = 0.5;
/** Chrome throws on anything slower, except a full stop. */
const MIN_RATE = 0.0625;

/** The fader's step: 0.1% is finer than a pixel on *Wide*. */
export const faderStep = (range: TempoRange): number => (range === 100 ? 0.5 : 0.1);

export function setPercent(tempo: Tempo, percent: number): Tempo {
  const within = Math.min(tempo.range, Math.max(-tempo.range, percent));
  return { ...tempo, percent: Math.round(within * 10) / 10 };
}

/** A smaller range pulls the tempo in with it. */
export const setRange = (tempo: Tempo, range: TempoRange): Tempo =>
  setPercent({ ...tempo, range }, tempo.percent);

export const nudge = (tempo: Tempo, direction: 1 | -1): Tempo =>
  setPercent(tempo, tempo.percent + direction * KEY_STEP);

/** For an audio element's `playbackRate`. */
export const playbackRate = (percent: number): number =>
  percent <= -100 ? 0 : Math.max(MIN_RATE, 1 + percent / 100);

export function formatTempo(percent: number): string {
  if (percent === 0) return '±0%';
  return `${percent > 0 ? '+' : '−'}${Math.abs(percent).toFixed(1)}%`;
}

/** What's remembered between tracks and visits: everything but the tempo itself. */
export function isTempoChoice(value: unknown): value is Pick<Tempo, 'range' | 'keyLock'> {
  if (typeof value !== 'object' || value === null) return false;
  const { range, keyLock } = value as Partial<Record<keyof Tempo, unknown>>;
  return TEMPO_RANGES.some((known) => known === range) && typeof keyLock === 'boolean';
}
