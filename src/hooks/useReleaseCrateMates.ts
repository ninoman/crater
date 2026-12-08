import type { ItemKey } from '../bandcamp';
import { sendMessage } from '../shared/messages';
import type { ReleaseCrateMatesResult } from '../shared/releaseCrateMates';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type ReleaseCrateMatesView = QueryView<ReleaseCrateMatesResult>;

/**
 * Fetches your crate mates who own a release and asks again as the worker reports its supporters
 * scanned. Waits for `enabled`, so the worker has saved the open release first.
 */
export function useReleaseCrateMates(releaseKey: ItemKey, enabled: boolean): ReleaseCrateMatesView {
  return useWorkerQuery(
    releaseKey,
    () => sendMessage('getReleaseCrateMates', { itemKey: releaseKey }),
    { refetchOn: ['releaseCrateMates'], enabled },
  ).view;
}
