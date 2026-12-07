import type { CrateMateStanding } from '../shared/crateMates';
import { sendMessage } from '../shared/messages';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

/** `data` is null when the fan isn't on your leaderboard. */
export type CrateMateStandingView = QueryView<CrateMateStanding | null>;

/** Looks up where a fan stands among your crate mates, once per fan. */
export function useCrateMateStanding(fanId: number): CrateMateStandingView {
  return useWorkerQuery(`standing:${fanId}`, () => sendMessage('getCrateMateStanding', { fanId }))
    .view;
}
