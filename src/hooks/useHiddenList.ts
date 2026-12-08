import { useCallback } from 'react';
import { type HiddenEntry, type HideTarget, hideTargetKey } from '../shared/hide';
import { sendMessage } from '../shared/messages';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type HiddenListView = QueryView<HiddenEntry[]>;

/** Everything you hid, for the popup (decisions §22). `unhide` drops the entry at once. */
export function useHiddenList(): {
  view: HiddenListView;
  reload: () => void;
  unhide: (target: HideTarget) => void;
} {
  const { view, reload, setView } = useWorkerQuery('hidden', () => sendMessage('listHidden', {}));

  const unhide = useCallback(
    (target: HideTarget) => {
      const key = hideTargetKey(target);
      setView((current) =>
        current.state === 'ready'
          ? {
              ...current,
              data: current.data.filter((entry) => hideTargetKey(entry.target) !== key),
            }
          : current,
      );
      sendMessage('unhide', { target }).catch((error: unknown) => {
        setView({ state: 'error', error: String(error) });
      });
    },
    [setView],
  );

  return { view, reload, unhide };
}
