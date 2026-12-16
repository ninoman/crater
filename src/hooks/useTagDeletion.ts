import { useState } from 'react';
import type { TagOption } from '../ui';
import { useTags } from './useTags';

interface Pending {
  tag: TagOption;
  releases: number;
  accounts: number;
}

export interface TagDeletion {
  pending: Pending | null;
  busy: boolean;
  ask: (tag: TagOption) => void;
  cancel: () => void;
  confirm: () => void;
}

/** Deleting a tag, behind a confirmation that says what it's on. */
export function useTagDeletion(onError: (message: string) => void): TagDeletion {
  const { exportBackup, remove } = useTags();
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const report = (error: unknown) =>
    onError(error instanceof Error ? error.message : String(error));
  return {
    pending,
    busy,
    ask(tag) {
      // The backup already holds what each tag is on, across both lists and your followings.
      exportBackup().then((backup) => {
        const entry = backup.tags.find((candidate) => candidate.name === tag.name);
        setPending({
          tag,
          releases: entry?.items.length ?? 0,
          accounts: entry?.assignments.length ?? 0,
        });
      }, report);
    },
    cancel: () => setPending(null),
    confirm() {
      if (!pending) return;
      setBusy(true);
      remove(pending.tag.id)
        .catch(report)
        .finally(() => {
          setBusy(false);
          setPending(null);
        });
    },
  };
}
