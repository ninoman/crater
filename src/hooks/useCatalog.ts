import { useCallback, useEffect, useRef, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import type { CatalogResult, CatalogRow, CatalogWant } from '../shared/catalog';
import { onWorkerEvent, sendMessage } from '../shared/messages';
import { type RowActions, useRowActions } from './rowActions';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

/** The rows sit in `rows` so the shared row actions can edit them like other lists'. */
export type CatalogData = CatalogResult & { rows: CatalogRow[] };
export type CatalogView = QueryView<CatalogData>;

const withRows = (result: CatalogResult): CatalogData =>
  result.state === 'ready' ? result : { ...result, rows: [] };

/**
 * The Artist or Label tab of a release (decisions §60). Until `active` (the tab first shown)
 * it only asks the cache, so a tab that doesn't apply can hide without reading Bandcamp; from
 * then on its reads are queued. The worker pushes each read's answer, built with the default
 * switches, so while "Count album buyers" is off it asks again. `retry` queues the reads anew
 * after they stopped.
 */
export function useCatalog(
  kind: CatalogWant['kind'],
  releaseKey: ItemKey,
  { enabled, active, albumBuyers }: { enabled: boolean; active: boolean; albumBuyers: boolean },
): RowActions & { view: CatalogView; retry: () => void } {
  const [read, setRead] = useState(false);
  useEffect(() => {
    if (active) setRead(true);
  }, [active]);

  const { view, reload, refresh, supply, setView } = useWorkerQuery(
    `${kind}:${releaseKey}:${albumBuyers}:${read}`,
    async () =>
      withRows(await sendMessage('getCatalog', { kind, itemKey: releaseKey, albumBuyers, read })),
    { enabled },
  );

  useEffect(() => {
    if (!enabled) return;
    return onWorkerEvent('catalog', (result) => {
      if (result.kind !== kind || result.releaseKey !== releaseKey) return;
      if (albumBuyers) supply(withRows(result));
      else refresh();
    });
  }, [kind, releaseKey, enabled, albumBuyers, supply, refresh]);

  const fail = useCallback(
    (error: unknown) => setView({ state: 'error', error: String(error) }),
    [setView],
  );
  const actions = useRowActions(kind, setView, refresh, fail);
  // Coming back to the tab after its job was dropped asks again, which queues the reads anew,
  // rather than showing the old failure (decisions §62). Try again does the same in place.
  const dropped = view.state === 'ready' && view.data.state === 'reading' && !view.data.queued;
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current && read && dropped) reload();
    wasActive.current = active;
  }, [active, read, dropped, reload]);

  // `read` is already on: asking again queues the reads.
  return { view, retry: reload, ...actions };
}
