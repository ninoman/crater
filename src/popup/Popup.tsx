import { useSyncStatus } from '../hooks/useSyncStatus';
import { useTaggingOn } from '../hooks/useTaggingOn';
import { useWorkerStatus } from '../hooks/useWorkerStatus';
import { useWrappedEntry } from '../hooks/useWrappedEntry';
import { EmptyState, StatusDot, Tabs } from '../ui';
import { ClearData } from './ClearData';
import { CsvExport } from './CsvExport';
import { DatabaseBackup } from './DatabaseBackup';
import { DiagnosticsCopy } from './DiagnosticsCopy';
import { HiddenList } from './HiddenList';
import { HostAccessNotice } from './HostAccessNotice';
import { TagBackup } from './TagBackup';
import { ScannerSummary } from './ScannerSummary';
import { SettingsPanel } from './SettingsPanel';
import { SyncSummary } from './SyncSummary';
import { WrappedPromoCard, WrappedReplayRow } from './WrappedEntry';

function SyncBody() {
  const { view, resync } = useSyncStatus();

  switch (view.state) {
    case 'loading':
      return <EmptyState title="Loading…" />;
    case 'unreachable':
      return (
        <EmptyState
          tone="error"
          title="Background worker unreachable"
          description="Try reloading the extension from your browser’s extensions page."
        />
      );
    case 'ready':
      if (view.status.state === 'logged-out') {
        return (
          <EmptyState
            title="Log in to Bandcamp"
            description="Open any bandcamp.com page while logged in, and Crater will sync your collection."
          />
        );
      }
      return <SyncSummary status={view.status} now={view.checkedAt} onResync={resync} />;
  }
}

function StatusTab({ connected }: { connected: boolean }) {
  const wrapped = useWrappedEntry();
  return (
    <>
      {wrapped.state === 'on' && <WrappedPromoCard entry={wrapped} />}
      <SyncBody />
      {connected && <ScannerSummary />}
      {wrapped.state === 'on' && <WrappedReplayRow entry={wrapped} />}
    </>
  );
}

function SettingsTab() {
  return <SettingsPanel />;
}

// Occasional, file-level jobs kept apart from everyday settings, with Clear away from them.
function DataTab() {
  const tagging = useTaggingOn();
  return (
    <>
      {tagging && <TagBackup />}
      <CsvExport />
      <DatabaseBackup />
      <DiagnosticsCopy />
      <ClearData />
    </>
  );
}

export function Popup() {
  const worker = useWorkerStatus();

  return (
    <div className="dh-popup">
      <header className="dh-popup__header">
        <h1 className="dh-popup__title">Crater</h1>
        <span className="dh-popup__status">
          {worker.state === 'connected' && <StatusDot tone="ok">v{worker.version}</StatusDot>}
          {worker.state === 'connecting' && <StatusDot tone="neutral">Connecting…</StatusDot>}
          {worker.state === 'unreachable' && <StatusDot tone="error">Worker unreachable</StatusDot>}
        </span>
      </header>
      <HostAccessNotice />
      <Tabs
        label="Crater"
        items={[
          {
            value: 'status',
            label: 'Status',
            content: <StatusTab connected={worker.state === 'connected'} />,
          },
          { value: 'settings', label: 'Settings', content: <SettingsTab /> },
          { value: 'data', label: 'Data', content: <DataTab /> },
          // What you hid from recommendations, to unhide (decisions §22).
          { value: 'hidden', label: 'Hidden', content: <HiddenList /> },
        ]}
      />
    </div>
  );
}
