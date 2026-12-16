// How much the scanner reads per request and per release. Fixed since they left the settings
// panel (decisions §5, 2026-12-16).

/** Purchases per collection request. Bigger pages mean fewer, slower requests. */
export const COLLECTION_BATCH_SIZE = 100;
/** Supporters paged per release, most recent first. */
export const SUPPORTERS_PER_RELEASE = 500;
