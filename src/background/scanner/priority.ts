// Queue priorities, most urgent first (decisions §5).

/** The release open in the most recent tab, and its supporters. */
export const FOREGROUND = 1;
/** Releases opened earlier, and their supporters. */
export const BACKGROUND = 2;
/**
 * Latest reads of your top lately crate mates (decisions §11): after anything you opened, before the
 * seed backlog, which can take days and would hold them up. A fraction, so SEED's stored value
 * stays as it is.
 */
export const LATELY_RESCAN = 2.5;
/**
 * The best seed fans from the first lists, read before the rest of the lists so the first crate
 * mates show up in minutes, not after a 1,000-release backlog (decisions §5).
 */
export const SEED_FIRST_FANS = 2.75;
/** Your own releases' supporter lists, queued after each sync of your collection. */
export const SEED = 3;
/**
 * Release pages of this year's buys with no tags yet, read for Wrapped's sub-genres (decisions
 * §44): the page alone, one request each. After the seed lists, before their fans. With seeding
 * on, the seed job reads the same page first and this one is never queued apart from it.
 */
export const TAG_READS = 3.1;
/**
 * Their supporters' scans, after every seed list is in (decisions §5): horizontal, ranked across
 * all your releases at once instead of release by release.
 */
export const SEED_FANS = 3.25;

// Ranks order jobs within one priority and place in line (decisions §12). A release job is 0,
// so its supporter list is in before any of its fans run; fans waiting for a profile hold their
// pass-0 place, 1 to the supporter cap.

/** A profiled fan who reads behind every profile still waiting. */
export const DEFERRED_RANK = 1_000_000;
/** A full scan, after every quick read and profile of the same release. */
export const FULL_SCAN_RANK = 2_000_000;

/**
 * Where a profiled fan's collection read goes: before the profiles still waiting when it reads
 * ahead, else after them, best similarity first either way.
 */
export function profiledRank(similarity: number, ahead: boolean): number {
  const order = 1 / (1 + similarity);
  return ahead ? order : DEFERRED_RANK + order;
}

/**
 * Weekly reads of the accounts you follow (decisions §23): after the seed backlog, so a first
 * install fills in crate mates before it spends a request per follow. Opening the follows tab
 * moves waiting reads up to BACKGROUND.
 */
export const FOLLOW_RELEASES = 3.5;
