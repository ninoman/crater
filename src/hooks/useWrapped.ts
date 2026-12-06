import { useCallback, useEffect, useRef, useState } from 'react';
import { sendMessage } from '../shared/messages';
import type { WrappedSummary } from '../shared/wrapped';
import type { NotEnoughReason } from '../shared/wrappedResult';

/**
 * - `loading`: asking the worker.
 * - `not-enough-data`: no recap for this year. `reason` is `not-synced` (your collection was never
 *   synced) or `too-few-buys`; `buys` of `needed` dated buys that year.
 * - `error`: the worker didn't answer or failed; `reload` asks again.
 * - `ready`: the summary, all 15 slides in story order.
 */
export type WrappedView =
  | { state: 'loading' }
  | { state: 'not-enough-data'; reason: NotEnoughReason; buys: number; needed: number }
  | { state: 'error'; error: string }
  | { state: 'ready'; summary: WrappedSummary };

/** Fetches your Crater Wrapped for `year`, again when the year changes or on `reload`. */
export function useWrapped(year: number): { view: WrappedView; reload: () => void } {
  const [view, setView] = useState<WrappedView>({ state: 'loading' });
  // Only the newest request may set the view, so a slow answer for another year can't win.
  const latest = useRef(0);

  const load = useCallback(() => {
    const request = ++latest.current;
    setView({ state: 'loading' });
    sendMessage('getWrapped', { year }).then(
      (result) => {
        if (request !== latest.current) return;
        if (result.status === 'ready') setView({ state: 'ready', summary: result.summary });
        else
          setView({
            state: 'not-enough-data',
            reason: result.reason,
            buys: result.buys,
            needed: result.needed,
          });
      },
      (error: unknown) => {
        if (request === latest.current) setView({ state: 'error', error: String(error) });
      },
    );
  }, [year]);

  useEffect(load, [load]);

  return { view, reload: load };
}
