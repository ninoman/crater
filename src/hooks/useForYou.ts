import type { ForYouMode, ForYouResult } from '../shared/forYou';
import { sendMessage } from '../shared/messages';
import { keepHeard } from './keptOrder';
import { type RowActions, useRowActions } from './rowActions';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type ForYouView = QueryView<ForYouResult>;

/**
 * Fetches For you in `mode`, again whenever the mode or `hideHeard` changes. `hide` drops the
 * rows it covers and re-fetches, so the next picks move up; `reload` asks again, e.g. after an
 * error; `refresh` asks again without going back to loading, once any request in flight answers.
 */
export function useForYou(
  mode: ForYouMode,
  hideHeard: boolean,
): RowActions & { view: ForYouView; reload: () => void; refresh: () => void } {
  const { view, reload, refresh, setView } = useWorkerQuery(
    `${mode}:${hideHeard}`,
    () => sendMessage('getForYou', { mode, hideHeard }),
    {
      merge: (shown, next) =>
        hideHeard ? { ...next, rows: keepHeard(shown.rows, next.rows) } : next,
    },
  );
  const actions = useRowActions('for-you', setView, refresh, (error) =>
    setView({ state: 'error', error: String(error) }),
  );
  return { view, reload, refresh, ...actions };
}
