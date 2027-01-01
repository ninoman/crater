import { describe, expect, it } from 'vitest';
import { agreedBpm, type BpmReading, type PartReadings, votedBpm } from './bpm';

const at = (bpm: number, confidence: number): BpmReading => ({ bpm, confidence });
const part = (overall: BpmReading, kicks: BpmReading): PartReadings => ({ overall, kicks });

// "Nüw Idol - Restore", a 128 BPM track, as read on 2027-01-01.
const STEADY = part(at(127.99, 0.92), at(128, 0.95));
const TRAP = part(at(102.42, 0.89), at(127.97, 0.95));
const BREAKDOWN = part(at(171, 0.2), at(91.9, 0));

describe('agreedBpm', () => {
  it('takes two clear parts at the same tempo', () => {
    expect(agreedBpm(STEADY, part(at(128.3, 0.8), null))).toBe(127.99);
  });

  it('reads 128 where a busy rhythm passes for 102', () => {
    expect(agreedBpm(TRAP, TRAP)).toBeCloseTo(127.97);
  });

  it('keeps a tempo of 104 that the kicks confirm', () => {
    const slow = part(at(104, 0.92), at(104, 0.95));
    expect(agreedBpm(slow, slow)).toBe(104);
  });

  it('asks for a third part when one is unclear or differs', () => {
    expect(agreedBpm(STEADY, BREAKDOWN)).toBeNull();
    expect(agreedBpm(STEADY, part(at(140, 0.9), at(140, 0.9)))).toBeNull();
  });
});

describe('votedBpm', () => {
  it('reads 128 from parts that disagree between 102 and 128', () => {
    expect(votedBpm([TRAP, part(at(102.4, 0.9), at(128, 0.92)), STEADY])).toBeCloseTo(128, 0);
  });

  it('lets a breakdown count little', () => {
    expect(votedBpm([BREAKDOWN, STEADY, BREAKDOWN])).toBe(128);
  });

  it('gives no number without a clear winner', () => {
    expect(votedBpm([])).toBeNull();
    expect(votedBpm([BREAKDOWN, BREAKDOWN, part(null, null)])).toBeNull();
    expect(
      votedBpm([part(at(100, 0.8), null), part(at(120, 0.8), null), part(at(140, 0.8), null)]),
    ).toBeNull();
    // One lone, doubtful reading.
    expect(votedBpm([part(at(128, 0.5), null)])).toBeNull();
  });
});
