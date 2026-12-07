import { useEffect, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import type { Collectors } from '../shared/itemList';
import { sendMessage } from '../shared/messages';
import type { QueryView } from './useWorkerQuery';

/** Who else has `itemKey`, fetched the first time `open` turns true, then kept (decisions §34). */
export function useCollectors(itemKey: ItemKey, open: boolean): QueryView<Collectors> | null {
  const [view, setView] = useState<QueryView<Collectors> | null>(null);
  const [asked, setAsked] = useState(false);
  if (open && !asked) setAsked(true);

  useEffect(() => {
    if (!asked) return;
    let live = true;
    setView({ state: 'loading' });
    sendMessage('getCollectors', { itemKey }).then(
      (collectors) => {
        if (!live) return;
        setView(
          collectors
            ? { state: 'ready', data: collectors, loadedAt: Date.now() }
            : { state: 'error', error: 'Log in to Bandcamp to see who else has it.' },
        );
      },
      () => {
        if (live) setView({ state: 'error', error: 'Bandcamp didn’t answer. Try again.' });
      },
    );
    return () => {
      live = false;
    };
  }, [asked, itemKey]);

  return view;
}
