import { useEffect, useRef } from 'react';
import { DEFAULT_SETTINGS, loadSettings } from '../shared/settings';

/** The saved *Count a track as heard after* seconds, as a ref the play handlers read live. */
export function useHeardAfter(): { readonly current: number } {
  const seconds = useRef(DEFAULT_SETTINGS.heardAfterSeconds);
  useEffect(() => {
    let cancelled = false;
    loadSettings().then(
      (settings) => {
        if (!cancelled) seconds.current = settings.heardAfterSeconds;
      },
      () => undefined, // keeps the default
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return seconds;
}
