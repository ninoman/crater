import type { CrateMatesResult } from '../shared/crateMates';
import { sendMessage } from '../shared/messages';
import { type QueryView, useWorkerQuery, type WorkerQuery } from './useWorkerQuery';

export type CrateMatesView = QueryView<CrateMatesResult>;

/**
 * Fetches the crate-mates leaderboard on mount, and again in place after each recompute. `reload`
 * asks again, e.g. after an error; `refresh` asks again without going back to loading, e.g. while
 * a scan fills it in.
 */
export function useCrateMates(): Pick<
  WorkerQuery<CrateMatesResult>,
  'view' | 'reload' | 'refresh'
> {
  const { view, reload, refresh } = useWorkerQuery(
    'crateMates',
    () => sendMessage('getCrateMates', {}),
    { refetchOn: ['crateMatesRecomputed'] },
  );
  return { view, reload, refresh };
}
