import { useRef, useState } from 'react';
import { useDatabaseBackup } from '../hooks/useDatabaseBackup';
import { useImportNotice } from '../hooks/useImportNotice';
import { importNoticeText, type ImportPhase } from '../shared/backupFile';
import { Button, ConfirmDialog, StatusDot } from '../ui';

function phaseText(phase: ImportPhase | null): string {
  switch (phase) {
    case null:
      return 'Checking the file…';
    case 'snapshotting':
      return 'Saving a safety copy…';
    case 'writing':
      return 'Importing…';
    case 'cleanup':
      return 'Finishing…';
  }
}

/** Export and import of the whole database; import replaces everything, behind a confirm dialog. */
export function DatabaseBackup() {
  const { status, exportBackup, importBackup } = useDatabaseBackup();
  const { notice, dismiss } = useImportNotice();
  const input = useRef<HTMLInputElement>(null);
  const [confirming, setConfirming] = useState(false);
  const working =
    status.state === 'loading' || status.state === 'working' || status.state === 'importing';

  return (
    <section className="dh-danger" aria-label="Backup">
      <div className="dh-danger__text">
        <span className="dh-danger__title">Full backup</span>
        <span className="dh-danger__status">
          {status.state === 'exported' && <StatusDot tone="ok">Exported</StatusDot>}
          {status.state === 'imported' && <StatusDot tone="ok">{status.summary}</StatusDot>}
          {status.state === 'error' && <StatusDot tone="error">{status.error}</StatusDot>}
          {status.state === 'working' &&
            (status.action === 'export' ? 'Exporting…' : 'Copying the file… keep this popup open.')}
          {status.state === 'importing' &&
            `${phaseText(status.phase)} You can close this popup; the import carries on.`}
          {status.state === 'loading' && 'Checking for an import in progress…'}
          {status.state === 'idle' &&
            'Everything Crater has stored, to a file you can restore here or on another machine.'}
        </span>
      </div>
      {notice && (
        <div className="dh-danger__text">
          <StatusDot tone={notice === 'restore-failed' ? 'error' : 'warning'}>
            {importNoticeText(notice)}
          </StatusDot>
          <Button variant="ghost" onClick={dismiss}>
            Dismiss
          </Button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="application/json,application/gzip,.json,.gz"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void importBackup(file);
        }}
      />
      <Button disabled={working} onClick={() => void exportBackup()}>
        Export
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Import a backup?"
        description="This deletes every scanned fan and collection, your synced collection, crate mates, tags, what you hid or heard, and the scan queue, and replaces them with the file's contents. Settings are kept."
        confirmLabel="Choose file…"
        onConfirm={() => {
          setConfirming(false);
          input.current?.click();
        }}
        trigger={<Button disabled={working}>Import…</Button>}
      />
    </section>
  );
}
