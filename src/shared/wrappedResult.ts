// What the worker answers `getWrapped` with (decisions §44).

import type { WrappedSummary } from './wrapped';

/**
 * Why there's no recap: your collection hasn't been synced yet, or the year has fewer dated buys
 * than a recap needs.
 */
export type NotEnoughReason = 'not-synced' | 'too-few-buys';

export type WrappedResult =
  | { status: 'ready'; summary: WrappedSummary }
  /** `buys`: dated buys that year; `needed`: how many a recap takes. */
  | { status: 'not-enough-data'; reason: NotEnoughReason; buys: number; needed: number };
