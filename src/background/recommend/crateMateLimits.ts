// Fixed crate-mate scoring limits, out of the settings panel since 2026-12-16.

/** Fans who own fewer releases are too small a sample to compare. */
export const MIN_COLLECTION_SIZE = 10;
/** Fans who own more, such as shops and archivists, are left out. */
export const MAX_COLLECTION_SIZE = 20_000;
/** Lately crate mates: a purchase counts half as much after this many months (decisions §11). */
export const LATELY_HALF_LIFE_MONTHS = 6;
/** Fans who bought less than this lately (purchases weighed by age) get no lately score. */
export const LATELY_MIN_PURCHASES = 5;
