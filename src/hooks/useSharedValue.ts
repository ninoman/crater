import { useCallback, useEffect, useState } from 'react';

/**
 * A value kept in chrome.storage.local and followed as it changes, so separate shadow roots on
 * one page (the profile's bulk bar and its sidebar) and other tabs stay in step. Starts at
 * `initial` until storage answers; stored values that fail `accept` are ignored.
 */
export function useSharedValue<T>(
  key: string,
  initial: T,
  accept: (value: unknown) => value is T,
): [T, (value: T) => void] {
  const [value, setValue] = useState(initial);

  useEffect(() => {
    let cancelled = false;
    chrome.storage.local.get(key).then(
      (stored) => {
        const saved: unknown = stored[key];
        if (!cancelled && accept(saved)) setValue(saved);
      },
      () => undefined, // keep the default
    );
    const onChanged = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      const change = changes[key];
      if (area !== 'local' || !change) return;
      setValue(accept(change.newValue) ? change.newValue : initial);
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => {
      cancelled = true;
      chrome.storage.onChanged.removeListener(onChanged);
    };
  }, [key, initial, accept]);

  const update = useCallback(
    (next: T) => {
      setValue(next);
      void chrome.storage.local.set({ [key]: next });
    },
    [key],
  );

  return [value, update];
}

export const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
export const isNumberOrNull = (value: unknown): value is number | null =>
  value === null || typeof value === 'number';

/** The stack the Stack tab shows, across pages (decisions §36). */
export const ACTIVE_STACK_KEY = 'activeStack';
/** The profile's sidebar, open or collapsed: apart from `sidebarOpen`, which release pages share. */
export const PROFILE_SIDEBAR_KEY = 'profileSidebarOpen';

export function useActiveStack(): [number | null, (stackId: number | null) => void] {
  return useSharedValue<number | null>(ACTIVE_STACK_KEY, null, isNumberOrNull);
}
