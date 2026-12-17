import { useCallback, useState } from 'react';
import { sendMessage } from '../shared/messages';
import type { ForgotOldData, KeepDays, StorageUsage } from '../shared/storageUsage';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type FreeUpSpaceState =
  | { state: 'idle' }
  | { state: 'running' }
  | { state: 'done'; forgot: ForgotOldData }
  | { state: 'error'; error: string };

/** The database's disk usage, and *Free up space* (decisions §68). */
export function useFreeUpSpace(): {
  usage: QueryView<StorageUsage>;
  status: FreeUpSpaceState;
  run: (keepDays: KeepDays) => Promise<void>;
} {
  const { view: usage, refresh } = useWorkerQuery('storageUsage', () =>
    sendMessage('getStorageUsage', {}),
  );
  const [status, setStatus] = useState<FreeUpSpaceState>({ state: 'idle' });

  const run = useCallback(
    async (keepDays: KeepDays) => {
      setStatus({ state: 'running' });
      try {
        setStatus({ state: 'done', forgot: await sendMessage('freeUpSpace', { keepDays }) });
        refresh();
      } catch (error) {
        setStatus({ state: 'error', error: String(error) });
      }
    },
    [refresh],
  );

  return { usage, status, run };
}
