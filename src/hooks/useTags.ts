import { useMemo } from 'react';
import type { ItemKey } from '../bandcamp';
import type {
  FollowingKey,
  TagRecord,
  TagAction,
  TagImportSummary,
  TagResult,
} from '../shared/following';
import type { TagBackup } from '../shared/tagBackup';
import { sendMessage } from '../shared/messages';
import { notifyFollowingChanged } from './followingChanges';
import { type QueryView, useWorkerQuery } from './useWorkerQuery';

export type TagsView = QueryView<TagRecord[]>;

export interface TagActions {
  create: (name: string) => Promise<TagResult>;
  rename: (id: number, name: string) => Promise<TagResult>;
  remove: (id: number) => Promise<void>;
  /** Adds or removes a tag on many followings. Answers with how many changed. */
  assign: (tagId: number, keys: FollowingKey[], action: TagAction) => Promise<number>;
  /** Adds or removes a tag on many wishlist items. Answers with how many changed. */
  assignItems: (tagId: number, itemKeys: ItemKey[], action: TagAction) => Promise<number>;
  exportBackup: () => Promise<TagBackup>;
  importBackup: (backup: TagBackup) => Promise<TagImportSummary>;
}

/** Runs a mutation, then tells every tag-reading hook to refetch. Rejects if the worker does. */
async function changing<T>(run: Promise<T>): Promise<T> {
  const result = await run;
  notifyFollowingChanged();
  return result;
}

const actions: TagActions = {
  create: (name) => changing(sendMessage('createTag', { name })),
  rename: (id, name) => changing(sendMessage('renameTag', { id, name })),
  remove: async (id) => {
    await changing(sendMessage('deleteTag', { id }));
  },
  assign: (tagId, keys, action) => changing(sendMessage('assignTag', { tagId, keys, action })),
  assignItems: (tagId, itemKeys, action) =>
    changing(sendMessage('assignItemTag', { tagId, itemKeys, action })),
  exportBackup: () => sendMessage('exportTags', {}),
  importBackup: (backup) => changing(sendMessage('importTags', { backup })),
};

/** Your tags by name, with the mutations. Every tag-reading hook refetches after one. */
export function useTags(): { view: TagsView } & TagActions {
  const { view } = useWorkerQuery('tags', () => sendMessage('listTags', {}), {
    followingChanges: true,
  });
  return useMemo(() => ({ view, ...actions }), [view]);
}
