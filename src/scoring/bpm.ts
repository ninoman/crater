// Picks a track's BPM from readings of a few of its parts (decisions §72).

import type { Bpm } from '../shared/bpm';

/** A tempo one method found in one part. Null: it found none. */
export type BpmReading = { bpm: number; confidence: number } | null;

/** One part, read two ways: from its whole sound, and from its kicks. */
export interface PartReadings {
  overall: BpmReading;
  kicks: BpmReading;
}

/** Below this a reading is a guess, and below `FAINT` it isn't even a vote. */
const SURE = 0.6;
const FAINT = 0.3;
/** What the votes for a tempo must add up to, and their share of all votes. */
const MIN_VOTES = 0.8;
const MIN_SHARE = 0.5;

const sameTempo = (a: number, b: number) => Math.abs(a / b - 1) < 0.015;

/** The tempo two parts both clearly have, so that no third is needed. Null when they don't. */
export function agreedBpm(a: PartReadings, b: PartReadings): Bpm {
  const first = partBpm(a);
  const second = partBpm(b);
  return first !== null && second !== null && sameTempo(first, second) ? first : null;
}

/**
 * The whole sound gives the better reading, except that a busy rhythm over a steady kick can pass
 * for 4/5 of the tempo (102.4 for 128). The kicks tell those apart.
 */
function partBpm({ overall, kicks }: PartReadings): Bpm {
  if (!overall || overall.confidence < SURE) return null;
  if (kicks && kicks.confidence >= SURE && Math.abs(kicks.bpm / overall.bpm - 1.25) < 0.01) {
    return kicks.bpm;
  }
  return overall.bpm;
}

/**
 * The tempo most of the readings vote for, weighed by confidence, so a breakdown counts little.
 * Null without a clear winner: no number beats a wrong one.
 */
export function votedBpm(parts: readonly PartReadings[]): Bpm {
  const tempos: { bpm: number; confidence: number; votes: number }[] = [];
  let allVotes = 0;
  for (const reading of parts.flatMap(({ overall, kicks }) => [overall, kicks])) {
    if (!reading || reading.confidence < FAINT) continue;
    const { bpm, confidence } = reading;
    allVotes += confidence;
    const tempo = tempos.find((other) => sameTempo(other.bpm, bpm));
    if (!tempo) {
      tempos.push({ bpm, confidence, votes: confidence });
      continue;
    }
    tempo.votes += confidence;
    // The surest reading names the tempo.
    if (confidence > tempo.confidence) Object.assign(tempo, { bpm, confidence });
  }
  const winner = tempos.sort((a, b) => b.votes - a.votes)[0];
  if (!winner || winner.votes < MIN_VOTES || winner.votes / allVotes < MIN_SHARE) return null;
  return winner.bpm;
}
