import { useRowStackMenu } from '../../hooks/stacksContext';
import type { RowActions } from '../../hooks/rowActions';
import type { CatalogView } from '../../hooks/useCatalog';
import { useListPlayer } from '../../hooks/useListPlayer';
import { useMemo } from 'react';
import type { CatalogReason, CatalogRow, CatalogStep, CatalogWant } from '../../shared/catalog';
import {
  Badge,
  Button,
  EmptyState,
  Notice,
  type NoticeItem,
  ReleaseRow,
  Segmented,
  Toolbar,
  VirtualRowList,
  WorkingState,
} from '../../ui';
import { PlayThrough, rowControls } from '../shared/RowControls';
import { CATALOG_ORDERS, type CatalogOrder, sortCatalogRows } from './catalogOrder';
import { formatReason } from './formatReason';

export interface CatalogListProps {
  kind: CatalogWant['kind'];
  view: CatalogView;
  /** Why queued reads aren't running right now (a back-off, offline, paused), or null. */
  wait: NoticeItem | null;
  actions: RowActions;
  retry: () => void;
  order: CatalogOrder;
  onOrderChange: (order: CatalogOrder) => void;
}

const NO_ROWS: readonly CatalogRow[] = [];

/** An artist's or label's releases, all in one list, ranked or newest first (decisions §60), or why not yet. */
export function CatalogList({
  kind,
  view,
  wait,
  actions,
  retry,
  order,
  onOrderChange,
}: CatalogListProps) {
  const ranked = view.state === 'ready' && view.data.state === 'ready' ? view.data.rows : NO_ROWS;
  const rows = useMemo(() => sortCatalogRows(ranked, order), [ranked, order]);
  const stackMenu = useRowStackMenu();
  const player = useListPlayer(rows, (matchKey) => actions.setHeard(matchKey, true, false), {
    id: kind,
    actions,
    docked: false,
  });

  if (view.state === 'loading') return <WorkingState title="Loading…" />;
  if (view.state === 'error') {
    return (
      <EmptyState
        tone="error"
        title="Background worker unreachable"
        description="Try reloading the extension from your browser’s extensions page."
      />
    );
  }
  const data = view.data;
  // Seen only while you're on the tab as it finds out it doesn't apply; then it hides.
  if (data.state === 'none') {
    return (
      <EmptyState
        title={kind === 'artist' ? 'No single artist to look up' : 'Not on a label'}
        description={
          kind === 'artist'
            ? 'This release is by various artists.'
            : 'This release is sold by its artist, with no label set.'
        }
      />
    );
  }
  if (data.state === 'reading') {
    // Still queued: the scanner retries it and the list appears on its own (decisions §62).
    if (data.queued) {
      return (
        <WorkingState title={stepText(data.step)} line={wait?.detail} paused={wait !== null} />
      );
    }
    return (
      <EmptyState
        tone="error"
        title="Couldn’t read this catalogue"
        description="Bandcamp didn’t answer as expected."
        action={
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        }
      />
    );
  }
  if (data.rows.length === 0) {
    return (
      <EmptyState
        title={
          kind === 'artist'
            ? `No other releases by ${data.name} found on Bandcamp`
            : `Nothing else on ${data.name} yet`
        }
      />
    );
  }

  return (
    <>
      {data.ambiguous && (
        <Notice tone="info">
          Several artists are called {data.name} on Bandcamp. Showing the releases we can tie to
          this one.
        </Notice>
      )}
      <Toolbar>
        <PlayThrough player={player} />
        <Segmented label="Order" options={CATALOG_ORDERS} value={order} onChange={onOrderChange} />
      </Toolbar>
      <VirtualRowList
        label={kind === 'artist' ? `Releases by ${data.name}` : `Releases on ${data.name}`}
        rows={player.rows}
        keyOf={(row) => row.matchKey}
        activeKey={player.current}
      >
        {(row) => (
          <ReleaseRow
            key={row.matchKey}
            release={row}
            reason={reasonText(row.reason)}
            sources={<RowBadges row={row} />}
            {...rowControls(row, player, actions, 'inline', stackMenu)}
          />
        )}
      </VirtualRowList>
    </>
  );
}

function RowBadges({ row }: { row: CatalogRow }) {
  if (!row.owned && row.soldOn === null) return null;
  return (
    <>
      {row.owned && <Badge>Owned</Badge>}
      {row.soldOn !== null && <Badge>on {row.soldOn}</Badge>}
    </>
  );
}

export function reasonText(reason: CatalogReason): string {
  switch (reason.kind) {
    case 'bought':
      return formatReason({ ...reason, kind: 'co-owned' });
    case 'owners':
      return `${reason.owners} owner${reason.owners === 1 ? '' : 's'} known`;
    case 'unscanned':
      return 'Not scanned yet';
  }
}

export function stepText(step: CatalogStep): string {
  switch (step.kind) {
    case 'bands':
      return `Finding ${step.text} on Bandcamp…`;
    case 'albums':
      return `Searching Bandcamp for releases by ${step.text}…`;
    case 'dates':
      return 'Reading release dates…';
    case 'band':
      return step.origin === null
        ? 'Reading a catalogue…'
        : `Reading ${new URL(step.origin).hostname}…`;
  }
}
