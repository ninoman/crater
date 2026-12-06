// The covers a slide shows: its releases, one per matchKey, best first.

import { MAX_COVERS, type WrappedRelease } from '../../shared/wrapped';
import type { Credits } from './credits';
import type { Candidate } from './types';

/** Covers per backed artist or label. */
export const BACKED_COVERS = 3;

export function coversOf(
  credits: Credits,
  candidates: readonly Candidate[],
  max = MAX_COVERS,
): WrappedRelease[] {
  const seen = new Set<string>();
  return candidates
    .filter((candidate) => !seen.has(candidate.matchKey) && seen.add(candidate.matchKey))
    .slice(0, max)
    .map((candidate) => ('release' in candidate ? candidate.release : credits.release(candidate)));
}
