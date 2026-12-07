// What "Copy diagnostics" hands over: enough to see why scanning went wrong on someone else's
// machine. Public Bandcamp URLs and Crater's own state only, never cookies or tokens.

import type { ScannerStatus } from './scan';

/** What the scanner did about a failed request. */
export type ErrorOutcome = 'paused' | 'offline' | 'retrying' | 'dropped' | 'skipped';

/** Where outside the scanner an error came from (decisions D53). */
export type ErrorSource =
  | 'sync'
  | 'sync-wishlist'
  | 'sync-following'
  | 'sync-collection'
  | 'sync-hidden'
  | 'sync-giftsGiven'
  | 'sync-purchases'
  | 'sync-after'
  | 'wrapped-build'
  | 'wrapped-band-images'
  | 'wrapped-save-image'
  | 'wrapped-save-video'
  | 'import';

interface ErrorLogBase {
  at: number;
  /** The error's class, e.g. ParserError or HttpError. */
  name: string;
  /** Scanner: `<job kind> <target>: <error message>`. Elsewhere: the error's message. */
  message: string;
}

/** A scanner entry has an `outcome`; any other has a `source`. Entries stored before D53 are scanner ones. */
export type ErrorLogEntry =
  | (ErrorLogBase & { outcome: ErrorOutcome; source?: undefined })
  | (ErrorLogBase & { source: ErrorSource; outcome?: undefined });

export interface Diagnostics {
  version: string;
  browser: string;
  createdAt: string;
  scanner: ScannerStatus;
  /** Newest first. */
  errors: ErrorLogEntry[];
}

/** Readable times, so a pasted report needs no decoding. */
export function formatDiagnostics(diagnostics: Diagnostics): string {
  const errors = diagnostics.errors.map(({ at, ...entry }) => ({
    at: new Date(at).toISOString(),
    ...entry,
  }));
  return JSON.stringify({ ...diagnostics, errors }, null, 2);
}
