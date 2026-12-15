import { useRowStackMenu } from '../../hooks/stacksContext';
import type { RowActions } from '../../hooks/rowActions';
import type { CatalogView } from '../../hooks/useCatalog';
import { useListPlayer } from '../../hooks/useListPlayer';
import type { CatalogReason, CatalogRow, CatalogStep, CatalogWant } from '../../shared/catalog';
import {
  Badge,
  Button,
  EmptyState,
  Notice,
  ReleaseRow,
  RowList,
  SectionHeading,
  Toolbar,
  WorkingState,
} from '../../ui';
import { PlayThrough, rowControls } from '../shared/RowControls';
import { formatReason } from './formatReason';

export interface CatalogListProps {
  kind: CatalogWant['kind'];
  view: CatalogView;
  /** A notice above says why the scanner isn't running. */
  scanStopped: boolean;
  actions: RowActions;
  retry: () => void;
}

const NO_ROWS: readonly CatalogRow[] = [];

const TIERS: { tier: CatalogReason['kind']; heading: string }[] = [
  { tier: 'bought', heading: 'Bought by this release’s buyers' },
  { tier: 'owners', heading: 'Known owners' },
  { tier: 'unscanned', heading: 'Not scanned yet' },
];

/** An artist's or label's other releases, ranked in three tiers (decisions §60), or why not yet. */
export function CatalogList({ kind, view, scanStopped, actions, retry }: CatalogListProps) {
  const rows = view.state === 'ready' && view.data.state === 'ready' ? view.data.rows : NO_ROWS;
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
    if (data.queued && !scanStopped) return <WorkingState title={stepText(data.step)} />;
    return (
      <EmptyState
        tone="error"
        title={scanStopped ? 'Reading is paused' : 'Couldn’t read this catalogue'}
        description={
          scanStopped
            ? 'The notice above says why. The list appears once Crater can read Bandcamp again.'
            : 'Bandcamp didn’t answer as expected.'
        }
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
      </Toolbar>
      {TIERS.map(({ tier, heading }) => {
        const shown = player.rows.filter((row) => row.reason.kind === tier);
        if (shown.length === 0) return null;
        return (
          <section key={tier}>
            <SectionHeading>{heading}</SectionHeading>
            <RowList label={heading}>
              {shown.map((row) => (
                <ReleaseRow
                  key={row.matchKey}
                  release={row}
                  reason={reasonText(row.reason)}
                  sources={<RowBadges row={row} />}
                  {...rowControls(row, player, actions, 'inline', stackMenu)}
                />
              ))}
            </RowList>
          </section>
        );
      })}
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
    case 'band':
      return step.origin === null
        ? 'Reading a catalogue…'
        : `Reading ${new URL(step.origin).hostname}…`;
  }
}
