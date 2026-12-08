import { useCallback, useEffect, useRef, useState } from 'react';
import { sendMessage } from '../shared/messages';
import type { ScannerStatus } from '../shared/scan';

export type ScannerStatusView =
  | { state: 'loading' }
  | { state: 'ready'; status: ScannerStatus }
  | { state: 'error'; error: string };

/** Polls the scanner's queue, budget and pause state while mounted. */
export function useScannerStatus(
  pollMs = 1000,
): ScannerStatusView & { refresh: () => Promise<void> } {
  const [view, setView] = useState<ScannerStatusView>({ state: 'loading' });
  const inFlight = useRef(false);

  const refresh = useCallback(() => {
    return sendMessage('getScannerStatus', {}).then(
      (status) => setView({ state: 'ready', status }),
      (error: unknown) => setView({ state: 'error', error: String(error) }),
    );
  }, []);

  useEffect(() => {
    // A tick is skipped while the last ask is out: when the database is busy (a backup, say),
    // asks that each outlast the interval would pile up and slow it further.
    const poll = () => {
      if (inFlight.current) return;
      inFlight.current = true;
      void refresh().finally(() => {
        inFlight.current = false;
      });
    };
    poll();
    const timer = setInterval(poll, pollMs);
    return () => clearInterval(timer);
  }, [pollMs, refresh]);

  return { ...view, refresh };
}
