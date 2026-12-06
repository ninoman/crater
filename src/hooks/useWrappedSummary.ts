import { useEffect, useState } from 'react';
import type { WrappedSummary } from '../shared/wrapped';
import { sampleSummary } from '../wrapped/sampleSummary';

export type WrappedView =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; summary: WrappedSummary };

/**
 * The year's summary for the Wrapped page.
 * shortcut: sample data until step 2 asks the worker over the message bus (D44). `&state=` on
 * the page URL (loading, error, thin) shows the other states while there is no real data.
 */
export function useWrappedSummary(): WrappedView {
  const [view, setView] = useState<WrappedView>({ status: 'loading' });
  useEffect(() => {
    const state = new URLSearchParams(location.search).get('state');
    if (state === 'loading') return;
    const timer = setTimeout(() => {
      if (state === 'error')
        setView({ status: 'error', message: 'The summary could not be read.' });
      else
        setView({
          status: 'ready',
          summary: state === 'thin' ? { ...sampleSummary, eligible: false } : sampleSummary,
        });
    }, 400);
    return () => clearTimeout(timer);
  }, []);
  return view;
}
