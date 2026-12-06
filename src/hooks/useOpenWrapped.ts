import { useCallback, useState } from 'react';
import { sendMessage } from '../shared/messages';

export type OpenWrappedStatus = 'idle' | 'opening' | 'error';

/** Asks the worker to open the Wrapped page in a new tab, which also ends its promotion. */
export function useOpenWrapped(): { status: OpenWrappedStatus; open: () => void } {
  const [status, setStatus] = useState<OpenWrappedStatus>('idle');
  const open = useCallback(() => {
    setStatus('opening');
    sendMessage('openWrapped', {}).then(
      () => setStatus('idle'),
      () => setStatus('error'),
    );
  }, []);
  return { status, open };
}
