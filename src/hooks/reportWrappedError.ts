import { sendMessage } from '../shared/messages';

/** Hands a failed Wrapped save to the worker's error log (D53). Best effort: it must never throw. */
export function reportWrappedError(
  source: 'wrapped-save-image' | 'wrapped-save-video',
  error: unknown,
): void {
  const known = error instanceof Error;
  sendMessage('logWrappedError', {
    source,
    name: known ? error.name : 'Error',
    message: known ? error.message : String(error),
  }).catch(() => {});
}
