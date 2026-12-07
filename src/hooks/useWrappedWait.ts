import { useEffect, useState } from 'react';
import { sendMessage } from '../shared/messages';
import type { WrappedWait } from '../shared/wrappedWait';

/** Every poll also tells the worker the page still waits, so your purchases go first (§52). */
const POLL_MS = 1_000;

/**
 * While `active`, how far your first sync is, asked every second. `onReady` runs once it has
 * finished. Null until the first answer.
 */
export function useWrappedWait(active: boolean, onReady: () => void): WrappedWait | null {
  const [wait, setWait] = useState<WrappedWait | null>(null);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = () =>
      sendMessage('getWrappedWait', {}).then(
        (next) => {
          if (cancelled) return;
          setWait(next);
          if (next.state === 'ready') onReady();
          else timer = setTimeout(poll, POLL_MS);
        },
        // A worker restarting doesn't end the wait: ask again.
        () => {
          if (!cancelled) timer = setTimeout(poll, POLL_MS);
        },
      );
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, onReady]);

  return wait;
}
