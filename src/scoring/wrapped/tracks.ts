// Picks what each slide plays (research wrapped-content §1e): in story order, no release leads two
// slides, and a few alternates follow in case the first won't stream.

import type { WrappedTrack } from '../../shared/wrapped';
import type { Credits } from './credits';
import type { Candidate } from './types';

/** Alternates after the pick, for releases that turn out not to stream. */
export const ALTERNATES = 3;

/** A picker for one story: call it once per slide, in order. */
export function trackPicker(credits: Credits): (candidates: readonly Candidate[]) => WrappedTrack {
  const used = new Set<string>();
  return (candidates) => {
    const seen = new Set<string>();
    const fresh = candidates.filter((candidate) => {
      if (used.has(candidate.matchKey) || seen.has(candidate.matchKey)) return false;
      seen.add(candidate.matchKey);
      return true;
    });
    const [lead] = fresh;
    if (lead) used.add(lead.matchKey);
    return fresh
      .slice(0, ALTERNATES + 1)
      .map((candidate) =>
        'release' in candidate ? candidate.release : credits.release(candidate),
      );
  };
}
