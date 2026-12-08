import { useCallback, useMemo, useRef } from 'react';
import {
  type FollowingRecord,
  type FollowingKey,
  type FollowKind,
  sameFollowing,
} from '../shared/following';
import type { TagMode } from '../shared/tagFilter';
import { sendMessage } from '../shared/messages';
import { notifyFollowingChanged } from './followingChanges';
import { reuseUnchanged } from './reuseUnchanged';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type FollowingView = QueryView<readonly FollowingRecord[]>;

const byId = (row: FollowingRecord) => String(row.id);

/**
 * Followings of one kind passing the tag filter, newest first. Rows that didn't change keep
 * their object across refetches, so only their cards' changed parts re-render.
 */
export function useFollowing(
  kind: FollowKind,
  tagIds: number[],
  mode: TagMode,
): {
  view: FollowingView;
  setUnfollowed: (key: FollowingKey, unfollowed: boolean) => Promise<void>;
} {
  const { view: query } = useWorkerQuery(
    `${kind}:${mode}:${[...tagIds].sort().join(',')}`,
    () => sendMessage('listFollowing', { kind, tagIds, mode }),
    { followingChanges: true },
  );
  const last = useRef<readonly FollowingRecord[]>([]);
  const view = useMemo((): FollowingView => {
    if (query.state !== 'ready') return query;
    last.current = reuseUnchanged(last.current, query.data, byId, sameFollowing);
    return { ...query, data: last.current };
  }, [query]);

  const setUnfollowed = useCallback(async (key: FollowingKey, unfollowed: boolean) => {
    await sendMessage('setUnfollowed', { key, unfollowed });
    notifyFollowingChanged();
  }, []);

  return { view, setUnfollowed };
}
