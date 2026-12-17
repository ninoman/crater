import { useState } from 'react';
import { useFreeUpSpace } from '../hooks/useFreeUpSpace';
import { formatBytes, type StorageUsage } from '../shared/storageUsage';
import type { QueryView } from '../hooks/useWorkerQuery';
import { Button, ConfirmDialog, StatusDot } from '../ui';

function usageLine(usage: QueryView<StorageUsage>): string {
  if (usage.state === 'loading') return 'Checking how much space Crater uses…';
  if (usage.state === 'error' || usage.data.usedBytes === null) {
    return "Couldn't tell how much space Crater uses.";
  }
  return `Crater uses ${formatBytes(usage.data.usedBytes)} of disk.`;
}

/** Forgets fans not seen in a week, behind a confirm dialog (decisions §68). */
export function FreeUpSpace() {
  const { usage, status, run } = useFreeUpSpace();
  const [open, setOpen] = useState(false);

  return (
    <section className="dh-danger" aria-label="Free up space">
      <div className="dh-danger__text">
        <span className="dh-danger__title">Free up space</span>
        <span className="dh-danger__status">
          {status.state === 'done' && (
            <StatusDot tone="ok">
              Forgot {status.forgot.fans.toLocaleString()} fans and{' '}
              {status.forgot.items.toLocaleString()} releases.
            </StatusDot>
          )}
          {status.state === 'error' && (
            <StatusDot tone="error">Couldn't free up space: {status.error}</StatusDot>
          )}
          {status.state === 'running' && 'Forgetting old fans… This can take a few minutes.'}
          {status.state === 'idle' && usageLine(usage)}
        </span>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Free up space?"
        description="Forgets every scanned fan no release you opened has shown in the last week, instead of the usual month, and releases nobody left owns. You, your crate mates, fans waiting for a scan, your collection, wishlist, tags, stacks and what you hid or heard all stay. Forgotten fans are scanned again when a release you open lists them."
        confirmLabel="Free up space"
        busy={status.state === 'running'}
        onConfirm={() => void run().finally(() => setOpen(false))}
        trigger={<Button disabled={status.state === 'running'}>Free up space…</Button>}
      />
    </section>
  );
}
