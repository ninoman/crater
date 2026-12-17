import { useRowStackMenu } from '../../hooks/stacksContext';
import { type ReactNode, useEffect } from 'react';
import type { RowActions } from '../../hooks/rowActions';
import type { AlsoBoughtView } from '../../hooks/useAlsoBought';
import { useListPlayer } from '../../hooks/useListPlayer';
import type { ScanProgressView } from '../../hooks/useScanProgress';
import type { AlsoBoughtRow as RowData } from '../../shared/alsoBought';
import { Checkbox, EmptyState, Toolbar, ToolbarGroup, VirtualRowList } from '../../ui';
import { HideHeardToggle, PlayThrough, rowControls } from '../shared/RowControls';
import { AlsoBoughtRow } from './AlsoBoughtRow';
import { Gathering } from './Gathering';
import { WarmupProgress } from './WarmupProgress';

export interface AlsoBoughtListProps {
  view: AlsoBoughtView;
  progress: ScanProgressView;
  /** A notice above says why the scanner isn't running. */
  scanStopped: boolean;
  /** The first wait is over: during the warm-up, show the picks so far instead of the loader. */
  firstWaitOver: boolean;
  actions: RowActions;
  /** Heard releases are left out (decisions §22). The switch shows in every state. */
  hideHeard: boolean;
  onHideHeardChange: (hideHeard: boolean) => void;
  /** On a track of an album, whether the album's buyers count too (decisions §17); else null. */
  albumBuyers: { checked: boolean; onChange: (albumBuyers: boolean) => void } | null;
  /** A row started playing: from now on the list keeps its order. */
  onPlay: () => void;
}

const NO_ROWS: readonly RowData[] = [];

/** The recommendations, played one at a time or through in order, or why there aren't any yet. */
export function AlsoBoughtList({
  view,
  progress,
  scanStopped,
  firstWaitOver,
  actions,
  hideHeard,
  onHideHeardChange,
  albumBuyers,
  onPlay,
}: AlsoBoughtListProps) {
  // The first wait lets a running scan bring in more. A stopped one won't, and once the
  // supporters target is read more won't reshuffle the picks much, so don't hold them back.
  const showEarly = firstWaitOver || scanStopped || supportersRead(view);
  const shown = shownRows(view, showEarly);
  const stackMenu = useRowStackMenu();
  const player = useListPlayer(
    shown?.rows ?? NO_ROWS,
    (matchKey) => actions.setHeard(matchKey, true, false),
    { id: 'also-bought', actions, docked: false },
  );
  const playing = player.current !== null;
  useEffect(() => {
    if (playing) onPlay();
  }, [playing, onPlay]);

  return (
    <>
      <Toolbar>
        {shown && <PlayThrough player={player} />}
        <ToolbarGroup>
          {albumBuyers && (
            <Checkbox
              label="Count album buyers"
              checked={albumBuyers.checked}
              onChange={albumBuyers.onChange}
            />
          )}
          <HideHeardToggle checked={hideHeard} onChange={onHideHeardChange} />
        </ToolbarGroup>
      </Toolbar>
      <Body view={view} progress={progress} scanStopped={scanStopped} showEarly={showEarly}>
        {shown && (
          <VirtualRowList
            label={shown.label}
            rows={player.rows}
            keyOf={(row) => row.matchKey}
            activeKey={player.current}
          >
            {(row) => (
              <AlsoBoughtRow
                key={row.matchKey}
                row={row}
                {...rowControls(row, player, actions, 'inline', stackMenu)}
              />
            )}
          </VirtualRowList>
        )}
      </Body>
    </>
  );
}

function supportersRead(view: AlsoBoughtView): boolean {
  const warmup = view.state === 'ready' ? view.data.warmup : null;
  return warmup !== null && warmup.read >= warmup.readTarget;
}

/** The rows on show and the list's name, or null while none are. */
function shownRows(
  view: AlsoBoughtView,
  showEarly: boolean,
): { rows: readonly RowData[]; label: string } | null {
  if (view.state !== 'ready' || view.data.rows.length === 0) return null;
  const { rows, warmup } = view.data;
  if (!warmup) return { rows, label: 'Also bought' };
  return showEarly ? { rows, label: 'Early picks' } : null;
}

interface BodyProps {
  view: AlsoBoughtView;
  progress: ScanProgressView;
  scanStopped: boolean;
  showEarly: boolean;
  /** The list, when there are rows to show. */
  children: ReactNode;
}

function Body({ view, progress, scanStopped, showEarly, children }: BodyProps) {
  if (view.state === 'loading') return <Gathering title="Loading recommendations…" />;
  if (view.state === 'error') {
    return (
      <EmptyState
        tone="error"
        title="Background worker unreachable"
        description="Try reloading the extension from your browser’s extensions page."
      />
    );
  }
  const { rows, warmup } = view.data;
  if (warmup) {
    const early = showEarly && rows.length > 0;
    // Before the supporter list is in there's nothing to warm up yet: say what we're waiting for.
    const listed = progress.state === 'ready' && progress.progress.listed;
    if (!listed && !early) return <Waiting progress={progress} scanStopped={scanStopped} />;
    return (
      <>
        <WarmupProgress
          warmup={warmup}
          scanTotal={progress.state === 'ready' ? progress.progress.total : null}
          scanStopped={scanStopped}
          early={early}
        />
        {early && children}
      </>
    );
  }
  if (rows.length === 0) return <Waiting progress={progress} scanStopped={scanStopped} />;
  return children;
}

/** A wait the scan will end, or a final answer that it won't change. */
interface WaitState {
  busy: boolean;
  title: string;
  description?: string;
}

/** No rows yet: say what we're waiting for, over placeholders while the scan can still bring some. */
function Waiting({ progress, scanStopped }: { progress: ScanProgressView; scanStopped: boolean }) {
  const { busy, ...text } = waiting(progress, scanStopped);
  return busy ? <Gathering {...text} /> : <EmptyState {...text} />;
}

const SCAN_STOPPED: WaitState = {
  busy: false,
  title: 'No recommendations yet',
  description:
    'They appear as supporters are scanned, and the scanner is stopped for now. The notice above says why.',
};

function waiting(progress: ScanProgressView, scanStopped: boolean): WaitState {
  if (progress.state !== 'ready') return { busy: true, title: 'Checking scan status…' };
  const { scanned, total, listed } = progress.progress;
  if (scanStopped && (!listed || scanned < total)) return SCAN_STOPPED;
  if (!listed) {
    return {
      busy: true,
      title: 'Queued for scanning',
      description: "Crater will read this release's supporters shortly.",
    };
  }
  if (total === 0) {
    return {
      busy: false,
      title: 'No public supporters yet',
      description: "Nobody shows up as owning this release, so there's nothing to compare.",
    };
  }
  if (scanned < total) {
    return {
      busy: true,
      title: 'Scanning supporters…',
      description:
        "Recommendations appear once two supporters share a release you don't own. Collections are read slowly, to stay polite to Bandcamp.",
    };
  }
  return {
    busy: false,
    title: 'Nothing in common yet',
    description: `No release is shared by two of the ${total} supporters, apart from ones you own, wishlisted or hid.`,
  };
}
