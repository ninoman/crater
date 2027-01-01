import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TEMPO,
  formatTempo,
  isTempoChoice,
  nudge,
  playbackRate,
  setPercent,
  setRange,
  TEMPO_RANGES,
} from './tempo';

describe('tempo', () => {
  it('stays within every range', () => {
    for (const range of TEMPO_RANGES) {
      const tempo = { ...DEFAULT_TEMPO, range };
      expect(setPercent(tempo, 500).percent).toBe(range);
      expect(setPercent(tempo, -500).percent).toBe(-range);
    }
  });

  it('pulls the tempo in when the range gets smaller', () => {
    const wide = setPercent(setRange(DEFAULT_TEMPO, 100), -35.5);
    expect(setRange(wide, 16).percent).toBe(-16);
    expect(setRange(setPercent(wide, 4), 6).percent).toBe(4);
  });

  it('moves by half a percent a key press, up to the edge', () => {
    expect(nudge(DEFAULT_TEMPO, -1).percent).toBe(-0.5);
    expect(nudge(setPercent(DEFAULT_TEMPO, 10), 1).percent).toBe(10);
  });

  it('turns into a rate the browser accepts', () => {
    expect(playbackRate(0)).toBe(1);
    expect(playbackRate(100)).toBe(2);
    expect(playbackRate(-99)).toBe(0.0625);
    expect(playbackRate(-100)).toBe(0);
  });

  it('reads as one sign and one decimal', () => {
    expect([formatTempo(0), formatTempo(3), formatTempo(-12.5)]).toEqual([
      '±0%',
      '+3.0%',
      '−12.5%',
    ]);
  });

  it('only accepts a known range and a key lock as remembered', () => {
    expect(isTempoChoice({ range: 16, keyLock: true })).toBe(true);
    expect(isTempoChoice({ range: 50, keyLock: true })).toBe(false);
    expect(isTempoChoice({ range: 16 })).toBe(false);
    expect(isTempoChoice(null)).toBe(false);
  });
});
