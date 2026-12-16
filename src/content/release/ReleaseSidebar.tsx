import { type ReactNode, useState } from 'react';
import { isVariousArtists, type ReleasePageItem, readBandHeader } from '../../bandcamp';
import { useAlsoBought } from '../../hooks/useAlsoBought';
import { type CatalogView, useCatalog } from '../../hooks/useCatalog';
import { useScannerNotices } from '../../hooks/useScannerNotices';
import { useScanProgress } from '../../hooks/useScanProgress';
import { type StackReady, useStackReady } from '../../hooks/useStackReady';
import { StacksProvider } from '../../hooks/stacksContext';
import { useStacks } from '../../hooks/useStacks';
import { useSidebarNudgeTimes } from '../../hooks/useSidebarNudgeTimes';
import { useSharedValue } from '../../hooks/useSharedValue';
import { useStoredFlag } from '../../hooks/useStoredFlag';
import { useTimePassed } from '../../hooks/useTimePassed';
import { useWrappedCallout } from '../../hooks/useWrappedCallout';
import { useWorkerStatus, type WorkerStatus } from '../../hooks/useWorkerStatus';
import { Button, EmptyState, Panel, StatusDot, Tabs } from '../../ui';
import { useTagging } from '../shared/tagging';
import { StackReadyNudge } from '../stack/StackReadyNudge';
import { StackTab } from '../stack/StackTab';
import { AlsoBoughtList } from './AlsoBoughtList';
import { CatalogList } from './CatalogList';
import { isCatalogOrder } from './catalogOrder';
import { ComebackNudge } from './ComebackNudge';
import { shouldShowComebackNudge } from './comebackNudgeRule';
import { ReleasePageTags } from './ReleasePageTags';
import { ReorderButton } from './ReorderButton';
import { ScanHeader } from './ScanHeader';
import { useCurrentRelease } from './useCurrentRelease';
import { WrappedCallout } from './WrappedCallout';

/** The sidebar checks the queue's health less often than the popup does. */
const SCANNER_POLL_MS = 5000;

/** How long Also bought shows only the loader before early picks may appear. */
const EARLY_PICKS_AFTER_MS = 10_000;

export function ReleaseSidebar() {
  const release = useCurrentRelease();

  const [open, setOpen] = useStoredFlag('sidebarOpen', true);

  if (release.state === 'parser-broken') {
    return (
      <SidebarShell open={open} setOpen={setOpen}>
        <EmptyState
          tone="error"
          title="Parser broken"
          description="Bandcamp may have changed its page layout. Crater needs an update."
        />
      </SidebarShell>
    );
  }
  // Keyed so a new release starts its wait, and the early-picks timer, from scratch.
  return (
    <ReleaseRecommendations
      key={release.page.item.itemKey}
      item={release.page.item}
      open={open}
      setOpen={setOpen}
    />
  );
}

/**
 * Its hooks run while the sidebar is collapsed too, so the release you're looking at is still
 * scanned first.
 */
function ReleaseRecommendations({
  item,
  open,
  setOpen,
}: { item: ReleasePageItem } & Pick<SidebarShellProps, 'open' | 'setOpen'>) {
  const progress = useScanProgress(item);
  const notices = useScannerNotices(SCANNER_POLL_MS);
  // A broken parser drops failing jobs but doesn't stop the queue; the rest hold every read.
  const readsWait = notices.find((notice) => notice.id !== 'parser-broken') ?? null;
  const releaseSaved = progress.state !== 'loading';
  const [hideHeard, setHideHeard] = useStoredFlag('hideHeard.alsoBought', false);
  const [albumBuyers, setAlbumBuyers] = useStoredFlag('albumBuyers.alsoBought', true);
  const { view, reorder, holdOrder, ...actions } = useAlsoBought(item.itemKey, releaseSaved, {
    hideHeard,
    albumBuyers,
  });
  const firstWaitOver = useTimePassed(EARLY_PICKS_AFTER_MS);
  const [tab, setTab] = useState('also-bought');
  const [catalogOrder, setCatalogOrder] = useSharedValue('order.catalog', 'best', isCatalogOrder);
  const catalogOptions = (kind: string) => ({
    enabled: releaseSaved,
    active: open && tab === kind,
    albumBuyers,
  });
  const artist = useCatalog('artist', item.itemKey, catalogOptions('artist'));
  const label = useCatalog('label', item.itemKey, catalogOptions('label'));
  const artistApplies = !isVariousArtists(item.artist) && applies(artist.view);
  // Kept while you're on it, so it doesn't vanish under you as it finds there's no label.
  const labelApplies = tab === 'label' || applies(label.view);
  const tagging = useTagging();
  const stacks = useStacks();
  const stackVisible = open && tab === 'stack';
  const stackReady = useStackReady(stacks, stackVisible ? stacks.activeId : null);

  return (
    <SidebarShell
      open={open}
      setOpen={setOpen}
      stackReady={{
        ...stackReady,
        onOpen: (stackId) => {
          stacks.setActive(stackId);
          setTab('stack');
          setOpen(true);
          stackReady.done();
        },
      }}
      subtitle={`${item.artist} – ${item.title}`}
      actions={reorder && <ReorderButton onClick={reorder} />}
      onBodyScroll={tab === 'also-bought' ? holdOrder : undefined}
      picks={
        view.state === 'ready'
          ? { trusted: view.data.warmup === null, count: view.data.rows.length }
          : null
      }
    >
      {tagging && (
        <ReleasePageTags item={item} accountName={readBandHeader(document)?.name ?? item.artist} />
      )}
      <ScanHeader progress={progress} notices={notices} />
      <StacksProvider value={stacks}>
        <Tabs
          label="Recommendations"
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: 'also-bought',
              label: 'Also bought',
              content: (
                <AlsoBoughtList
                  view={view}
                  progress={progress}
                  scanStopped={notices.length > 0}
                  firstWaitOver={firstWaitOver}
                  actions={actions}
                  hideHeard={hideHeard}
                  onHideHeardChange={setHideHeard}
                  albumBuyers={
                    item.albumKey === null
                      ? null
                      : { checked: albumBuyers, onChange: setAlbumBuyers }
                  }
                  onPlay={holdOrder}
                />
              ),
            },
            ...(artistApplies
              ? [
                  {
                    value: 'artist',
                    label: 'Artist',
                    content: (
                      <CatalogList
                        kind="artist"
                        view={artist.view}
                        wait={readsWait}
                        actions={artist}
                        retry={artist.retry}
                        order={catalogOrder}
                        onOrderChange={setCatalogOrder}
                      />
                    ),
                  },
                ]
              : []),
            ...(labelApplies
              ? [
                  {
                    value: 'label',
                    label: 'Label',
                    content: (
                      <CatalogList
                        kind="label"
                        view={label.view}
                        wait={readsWait}
                        actions={label}
                        retry={label.retry}
                        order={catalogOrder}
                        onOrderChange={setCatalogOrder}
                      />
                    ),
                  },
                ]
              : []),
            {
              value: 'stack',
              label: 'Stack',
              content: (
                <StackTab stacks={stacks} release={item} visible={stackVisible} notices={notices} />
              ),
            },
          ]}
        />
      </StacksProvider>
    </SidebarShell>
  );
}

/** Shown unless the worker has said the tab doesn't apply (no label, or a VA page). */
function applies(view: CatalogView): boolean {
  return !(view.state === 'ready' && view.data.state === 'none');
}

interface SidebarShellProps {
  /** Open or collapsed, held across release pages. */
  open: boolean;
  setOpen: (open: boolean) => void;
  subtitle?: string;
  /** Header controls before the collapse button. The header stays put while the list scrolls. */
  actions?: ReactNode;
  onBodyScroll?: () => void;
  /** This release's Also bought picks, which may earn the collapsed sidebar a comeback nudge. */
  picks?: { trusted: boolean; count: number } | null;
  /** A stack that finished reading, which earns the collapsed sidebar a callout first. */
  stackReady?: {
    ready: StackReady | null;
    onOpen: (stackId: number) => void;
    done: () => void;
  };
  children: ReactNode;
}

/**
 * The docked panel, or the tab that brings it back. Open or collapsed holds across pages. Collapsed,
 * the tab may nudge you back when the picks have got good (decisions §30).
 */
function SidebarShell({
  open,
  setOpen,
  stackReady,
  subtitle,
  actions,
  onBodyScroll,
  picks = null,
  children,
}: SidebarShellProps) {
  const { collapsedAt, lastNudgeAt, markCollapsed, markNudged } = useSidebarNudgeTimes();
  // Fixed per page, so the times recorded here (later than this) keep the nudge hidden.
  const [now] = useState(Date.now);
  const worker = useWorkerStatus();
  // Here, not in the callout, so collapsing or opening the sidebar doesn't count another show.
  const wrapped = useWrappedCallout();

  if (!open) {
    const ready = stackReady?.ready ?? null;
    const nudge =
      ready === null &&
      picks !== null &&
      shouldShowComebackNudge({
        now,
        collapsedAt,
        lastNudgeAt,
        trusted: picks.trusted,
        picks: picks.count,
      });
    return (
      <div className="dh-sidebar__collapsed">
        <Button variant="primary" className="dh-sidebar__toggle" onClick={() => setOpen(true)}>
          Crater
        </Button>
        {ready && stackReady && (
          <StackReadyNudge
            ready={ready}
            onOpen={() => stackReady.onOpen(ready.stackId)}
            onDismiss={stackReady.done}
          />
        )}
        {nudge && (
          <ComebackNudge picks={picks.count} onOpen={() => setOpen(true)} onDismiss={markNudged} />
        )}
        <WrappedCallout callout={wrapped} docked={false} />
      </div>
    );
  }
  return (
    <Panel
      className="dh-sidebar"
      title="Dig deeper"
      subtitle={subtitle}
      actions={
        <>
          {actions}
          <Button
            variant="ghost"
            icon
            aria-label="Collapse Crater"
            onClick={() => {
              setOpen(false);
              markCollapsed();
            }}
          >
            ×
          </Button>
        </>
      }
      footer={<WorkerFooter status={worker} />}
      onBodyScroll={onBodyScroll}
    >
      <WrappedCallout callout={wrapped} docked />
      {children}
    </Panel>
  );
}

function WorkerFooter({ status }: { status: WorkerStatus }) {
  switch (status.state) {
    case 'connecting':
      return <StatusDot tone="neutral">Connecting…</StatusDot>;
    case 'connected':
      return <StatusDot tone="ok">Crater {status.version}</StatusDot>;
    case 'error':
      return <StatusDot tone="error">Background worker unreachable</StatusDot>;
  }
}
