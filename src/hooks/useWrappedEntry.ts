import { useEffect, useState } from 'react';
import {
  loadWrappedEntry,
  WRAPPED_FLAG_KEY,
  WRAPPED_PROMO_KEY,
  WRAPPED_SYNCED_KEY,
  type WrappedEntry,
} from '../shared/wrappedStore';

export type WrappedEntryView =
  | { state: 'loading' }
  /** The flag is off, it's out of season, the first sync is unfinished, or storage failed: no way into Wrapped shows. */
  | { state: 'off' }
  | ({ state: 'on' } & WrappedEntry);

/** This season's Wrapped entry state, kept current as any page changes it (decisions §44). */
export function useWrappedEntry(): WrappedEntryView {
  const [view, setView] = useState<WrappedEntryView>({ state: 'loading' });

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      loadWrappedEntry().then(
        (entry) => !cancelled && setView(entry ? { state: 'on', ...entry } : { state: 'off' }),
        () => !cancelled && setView({ state: 'off' }),
      );
    const onChanged = (changes: Record<string, unknown>, area: string) => {
      if (
        area === 'local' &&
        (WRAPPED_FLAG_KEY in changes ||
          WRAPPED_PROMO_KEY in changes ||
          WRAPPED_SYNCED_KEY in changes)
      ) {
        void load();
      }
    };
    void load();
    chrome.storage.onChanged.addListener(onChanged);
    return () => {
      cancelled = true;
      chrome.storage.onChanged.removeListener(onChanged);
    };
  }, []);

  return view;
}
