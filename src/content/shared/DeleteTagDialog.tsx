import type { TagDeletion } from '../../hooks/useTagDeletion';
import { ConfirmDialog } from '../../ui';

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function DeleteTagDialog({ pending, busy, cancel, confirm }: TagDeletion) {
  if (!pending) return null;
  const { tag, releases, accounts } = pending;
  const on = [
    count(releases, 'release', 'releases'),
    ...(accounts > 0 ? [count(accounts, 'account you follow', 'accounts you follow')] : []),
  ].join(' and ');
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !busy && cancel()}
      title={`Delete tag “${tag.name}”?`}
      description={`It’s on ${on}. Deleting it takes it off all of them and deletes its stack. This can’t be undone.`}
      confirmLabel="Delete tag"
      busy={busy}
      onConfirm={confirm}
    />
  );
}
