import type { WrappedRelease } from '../shared/wrapped';

/**
 * Covers for a slide's background that the slide doesn't already show in front: from `pools` in
 * order, each release once (maintainer, 2026-12-07: the crate and the background repeated).
 */
export function backdropCovers(
  shown: readonly WrappedRelease[],
  ...pools: readonly (readonly WrappedRelease[])[]
): WrappedRelease[] {
  const seen = new Set(shown.map((release) => release.itemKey));
  return pools.flat().filter((release) => !seen.has(release.itemKey) && seen.add(release.itemKey));
}
