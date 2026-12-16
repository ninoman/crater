import type { CrateMatesLatestResult } from '../shared/crateMatesLatest';
import { sendMessage } from '../shared/messages';
import { keepHeard } from './keptOrder';
import { type RowActions, useRowActions } from './rowActions';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type CrateMatesLatestView = QueryView<CrateMatesLatestResult>;

/**
 * Fetches Crate mates' latest on mount and whenever `hideHeard` changes. `hide` drops the rows
 * it covers and re-fetches; `reload` asks again, e.g. after an error; `refresh` asks again
 * without going back to loading.
 */
export function useCrateMatesLatest(
  hideHeard: boolean,
): RowActions & { view: CrateMatesLatestView; reload: () => void; refresh: () => void } {
  const { view, reload, refresh, setView } = useWorkerQuery(
    `latest:${hideHeard}`,
    () => sendMessage('getCrateMatesLatest', { hideHeard }),
    {
      merge: (shown, next) =>
        hideHeard ? { ...next, rows: keepHeard(shown.rows, next.rows) } : next,
    },
  );
  const actions = useRowActions('crate-mates', setView, refresh, (error) =>
    setView({ state: 'error', error: String(error) }),
  );
  return { view, reload, refresh, ...actions };
}
