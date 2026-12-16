import { useCallback, useEffect, useRef, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import type { AlsoBoughtPrefs, AlsoBoughtResult, AlsoBoughtRow } from '../shared/alsoBought';
import { onWorkerEvent, sendMessage } from '../shared/messages';
import { inRankOrder, isOutOfOrder, keepHeard, keepOrder } from './keptOrder';
import { type RowActions, useRowActions, withRows } from './rowActions';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type AlsoBoughtView = QueryView<AlsoBoughtResult>;

/**
 * Fetches the Also-bought list for a release and asks again after the worker's re-scores. Waits for
 * `enabled`, so the worker has saved the open release before the first score. Re-scores pushed
 * to tabs use the worker's defaults, so while the switches differ the list is asked for again.
 * Until `holdOrder` (a row played or the list scrolled), re-scores re-sort the list. After it
 * they keep the rows in place, and `reorder`, null while they're in rank order, applies the latest.
 */
export function useAlsoBought(
  releaseKey: ItemKey,
  enabled: boolean,
  { hideHeard, albumBuyers }: Required<AlsoBoughtPrefs>,
): RowActions & { view: AlsoBoughtView; reorder: (() => void) | null; holdOrder: () => void } {
  const [ranked, setRanked] = useState<readonly ItemKey[]>([]);
  // Refs, so holding doesn't re-subscribe and refetch.
  const held = useRef(false);
  const holdOrder = useCallback(() => {
    held.current = true;
  }, []);
  const shown = useRef<readonly AlsoBoughtRow[]>([]);

  // The newest rows, in the shown order once held.
  const arrange = useCallback(
    (result: AlsoBoughtResult) => {
      setRanked(result.rows.map((row) => row.matchKey));
      // A change of switches goes through loading, so `shown` is this `hideHeard`'s or empty.
      const rows = hideHeard ? keepHeard(shown.current, result.rows) : result.rows;
      return { ...result, rows: held.current ? keepOrder(shown.current, rows) : rows };
    },
    [hideHeard],
  );

  const { view, refresh, supply, setView } = useWorkerQuery(
    `${releaseKey}:${hideHeard}:${albumBuyers}`,
    async () =>
      arrange(await sendMessage('getAlsoBought', { itemKey: releaseKey, hideHeard, albumBuyers })),
    { enabled },
  );

  // Re-scores pushed to tabs use the worker's defaults, so while the switches differ, ask again.
  useEffect(() => {
    if (!enabled) return;
    return onWorkerEvent('alsoBought', (result) => {
      if (result.releaseKey !== releaseKey) return;
      if (!hideHeard && albumBuyers) supply(arrange(result));
      else refresh();
    });
  }, [releaseKey, enabled, hideHeard, albumBuyers, arrange, supply, refresh]);
  shown.current = view.state === 'ready' ? view.data.rows : [];

  const fail = useCallback(
    (error: unknown) => setView({ state: 'error', error: String(error) }),
    [setView],
  );
  // The re-score after a hide brings in the next rows.
  const actions = useRowActions('also-bought', setView, refresh, fail);

  const reorder = useCallback(
    () =>
      setView((current) =>
        withRows<AlsoBoughtRow, AlsoBoughtView>(current, (rows) => inRankOrder(rows, ranked)),
      ),
    [ranked, setView],
  );
  const outOfOrder = view.state === 'ready' && isOutOfOrder(view.data.rows, ranked);

  return { view, reorder: outOfOrder ? reorder : null, holdOrder, ...actions };
}
