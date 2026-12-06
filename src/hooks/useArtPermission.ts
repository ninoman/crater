import { useCallback, useEffect, useState } from 'react';
import { type ArtPermissionOutcome, WRAPPED_ART_KEY } from '../shared/wrappedStore';
import { usePermission } from './usePermission';

/** Cover art for Wrapped's share images and slide colours (decisions §44). */
export const WRAPPED_ART: chrome.permissions.Permissions = { origins: ['https://f4.bcbits.com/*'] };

/**
 * The cover-art permission, asked for once: call `askOnce` from the Start click on the Wrapped
 * page, since browsers prompt only on a user gesture. Declined, it isn't asked again this season,
 * and the page falls back to plain cards (`granted` false).
 */
export function useArtPermission(): { granted: boolean | null; askOnce: () => Promise<boolean> } {
  const { granted, request } = usePermission(WRAPPED_ART);
  const [outcome, setOutcome] = useState<ArtPermissionOutcome | null | undefined>(undefined);

  useEffect(() => {
    chrome.storage.local.get(WRAPPED_ART_KEY).then(
      (stored) => {
        const saved: unknown = stored[WRAPPED_ART_KEY];
        setOutcome(saved === 'granted' || saved === 'declined' ? saved : null);
      },
      () => setOutcome(null),
    );
  }, []);

  const askOnce = useCallback(async () => {
    if (granted) return true;
    if (outcome === 'declined') return false;
    const ok = await request();
    const next: ArtPermissionOutcome = ok ? 'granted' : 'declined';
    setOutcome(next);
    await chrome.storage.local.set({ [WRAPPED_ART_KEY]: next });
    return ok;
  }, [granted, outcome, request]);

  return { granted, askOnce };
}
