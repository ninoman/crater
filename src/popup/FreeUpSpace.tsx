import { useState } from 'react';
import { useFreeUpSpace } from '../hooks/useFreeUpSpace';
import type { QueryView } from '../hooks/useWorkerQuery';
import {
  DEFAULT_KEEP_DAYS,
  formatBytes,
  KEEP_DAYS_CHOICES,
  type KeepDays,
  type StorageUsage,
} from '../shared/storageUsage';
import { Button, ConfirmDialog, Segmented, StatusDot } from '../ui';

const KEEP_OPTIONS = KEEP_DAYS_CHOICES.map((days) => ({
  value: `${days}` as `${KeepDays}`,
  label: `${days} days`,
}));

function usageLine(usage: QueryView<StorageUsage>): string {
  if (usage.state === 'loading') return 'Checking how much space Crater uses…';
  if (usage.state === 'error' || usage.data.usedBytes === null) {
    return "Couldn't tell how much space Crater uses.";
  }
  return `Crater uses ${formatBytes(usage.data.usedBytes)} of disk.`;
}

/** Forgets fans not seen in the days you pick, behind a confirm dialog (decisions §68). */
export function FreeUpSpace() {
  const { usage, status, run } = useFreeUpSpace();
  const [open, setOpen] = useState(false);
  const [keepDays, setKeepDays] = useState<KeepDays>(DEFAULT_KEEP_DAYS);

  return (
    <section className="dh-danger" aria-label="Free up space">
      <div className="dh-danger__text">
        <span className="dh-danger__title">Free up space</span>
        <span className="dh-danger__status" role="status">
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
        description={`Forgets every scanned fan no release you opened has shown in the last ${keepDays} days, and releases nobody left owns. You, your crate mates, fans waiting for a scan, your collection, wishlist, tags, stacks and what you hid or heard all stay. Forgotten fans are scanned again when a release you open lists them.`}
        confirmLabel="Free up space"
        busy={status.state === 'running'}
        onConfirm={() => void run(keepDays).finally(() => setOpen(false))}
        trigger={<Button disabled={status.state === 'running'}>Free up space…</Button>}
      >
        <Segmented
          label="Keep fans seen in the last"
          options={KEEP_OPTIONS}
          value={`${keepDays}`}
          onChange={(value) => setKeepDays(Number(value) as KeepDays)}
          disabled={status.state === 'running'}
        />
      </ConfirmDialog>
    </section>
  );
}
