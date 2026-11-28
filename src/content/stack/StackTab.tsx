import { useEffect, useState } from 'react';
import type { ItemKey } from '../../bandcamp';
import { useListPlayer } from '../../hooks/useListPlayer';
import { type StackControls, useStack } from '../../hooks/useStack';
import type { Stacks } from '../../hooks/useStacks';
import type { StackMode, StackPickRow, StackPicksResult } from '../../shared/stacks';
import {
  Button,
  EmptyState,
  MiniCovers,
  Notice,
  type NoticeItem,
  NoticeStack,
  Progress,
  ReleaseRow,
  RowList,
  Segmented,
  Toolbar,
} from '../../ui';
import { Gathering } from '../release/Gathering';
import { PlayThrough, rowControls } from '../shared/RowControls';
import { useTagging } from '../shared/tagging';
import { StackPicker } from './StackPicker';
import { StackReleases } from './StackReleases';
import {
  builtText,
  isDraft,
  isLargeTag,
  queuedText,
  readingText,
  stackBody,
  viaText,
} from './stackText';

const MODES = [
  { value: 'common-ground', label: 'Common ground' },
  { value: 'lately', label: 'Lately' },
] as const satisfies readonly { value: StackMode; label: string }[];

const NO_ROWS: readonly StackPickRow[] = [];

export interface StackTabProps {
  stacks: Stacks;
  /** The release page's release, which Add to stack adds; null on your profile. */
  release: { itemKey: ItemKey } | null;
  /** The tab is on screen: only then are the stack's picks loaded and followed. */
  visible: boolean;
  /** Why the scanner isn't running, if it isn't. */
  notices: readonly NoticeItem[];
}

/** The Stack tab (decisions §32): the picker, then the active stack's releases and picks. */
export function StackTab({ stacks, release, visible, notices }: StackTabProps) {
  const tagging = useTagging();
  const { view, activeId } = stacks;

  if (view.state === 'loading') return <Gathering title="Loading your stacks…" />;
  if (view.state === 'unreachable') return <Unreachable />;

  const picker = (
    <StackPicker
      stacks={view.stacks}
      activeId={activeId}
      tagging={tagging}
      onPick={stacks.setActive}
      onNew={() => (release ? void stacks.create([release.itemKey]) : stacks.setActive(null))}
      onRename={(id, name) => void stacks.rename(id, name)}
      onDelete={(id) => void stacks.remove(id)}
    />
  );
  // A stale id (deleted in another tab, or its tag gone) shows as no stack.
  if (activeId === null || !stacks.active) {
    return (
      <>
        {picker}
        <EmptyState
          title={release ? 'Add a release to start a stack' : 'No stack yet'}
          description={
            release
              ? 'Crater shows what its buyers have in common with the others you add.'
              : `Tick releases in your collection or wishlist${tagging ? ', or pick a tag' : ''}.`
          }
          action={
            release && (
              <Button variant="primary" onClick={() => void stacks.create([release.itemKey])}>
                Add to stack
              </Button>
            )
          }
        />
      </>
    );
  }
  return (
    <>
      {picker}
      {/* Keyed so another stack starts from loading, with its own kept order. */}
      <ActiveStack
        key={activeId}
        stackId={activeId}
        stacks={stacks}
        release={release}
        visible={visible}
        notices={notices}
      />
    </>
  );
}

function ActiveStack({
  stackId,
  stacks,
  release,
  visible,
  notices,
}: StackTabProps & { stackId: number }) {
  const stack = useStack(stackId, visible);
  const { view } = stack;
  const { setActive } = stacks;
  useEffect(() => {
    if (view.state === 'gone') setActive(null);
  }, [view.state, setActive]);

  switch (view.state) {
    case 'loading':
    case 'gone':
      return <Gathering title="Loading stack…" />;
    case 'unreachable':
      return <Unreachable />;
    case 'ready': {
      const { result } = view;
      const inStack = release && result.releases.some((r) => r.itemKey === release.itemKey);
      return (
        <>
          {release && (
            <div className="dh-stack-add">
              {inStack ? (
                <Button disabled aria-label={`In ${result.name}`}>
                  ✓ In this stack
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => void stacks.add([release.itemKey], stackId)}
                  disabled={result.kind === 'tag'}
                  title={result.kind === 'tag' ? 'Tag stacks grow as you tag releases' : undefined}
                >
                  Add to stack
                </Button>
              )}
            </div>
          )}
          <StackReleases
            releases={result.releases}
            onRemove={result.kind === 'own' ? stack.removeRelease : null}
          />
          <Toolbar>
            <Segmented
              label="Rank picks by"
              options={MODES}
              value={result.mode}
              onChange={stack.setMode}
            />
          </Toolbar>
          <StackHeader
            result={result}
            receivedAt={view.receivedAt}
            notices={notices}
            onRead={stack.read}
          />
          <StackBodyView result={result} stack={stack} stacks={stacks} />
        </>
      );
    }
  }
}

function StackHeader({
  result,
  receivedAt,
  notices,
  onRead,
}: {
  result: StackPicksResult;
  receivedAt: number;
  notices: readonly NoticeItem[];
  onRead: () => void;
}) {
  const { status } = result;
  const total = status.ready + status.reading + status.unread;
  const reading = status.reading > 0;
  // Fixed per render pass: "updated" moves on with the next push.
  const [now] = useState(Date.now);
  return (
    <div className="dh-scan-header">
      <NoticeStack notices={notices} />
      {status.waitingForBudget && (
        <Notice tone="warning" title="Crater has used today’s requests.">
          Reading resumes at midnight. Picks so far stay.
        </Notice>
      )}
      {status.ahead > 0 && <p className="dh-scan-header__line">{queuedText(status.ahead)}</p>}
      {reading && status.ahead === 0 && (
        <>
          <p className="dh-scan-header__line">{readingText(status)}</p>
          <Progress value={status.ready} max={total} label="Stack releases read" />
        </>
      )}
      {!reading && status.ahead === 0 && status.unread > 0 && (
        <p className="dh-scan-header__line">
          {status.unread} not read{' '}
          <Button onClick={onRead} disabled={status.waitingForBudget}>
            Read these
          </Button>
        </p>
      )}
      {result.rows.length > 0 && !reading && (
        <p className="dh-scan-header__line">{builtText(result, receivedAt, now)}</p>
      )}
      {isDraft(result) && <p className="dh-scan-header__line">Add one more release to blend.</p>}
      {isLargeTag(result) && (
        <p className="dh-scan-header__line">
          Large tags lean toward your overall taste. Tick a few releases to narrow.
        </p>
      )}
    </div>
  );
}

function StackBodyView({
  result,
  stack,
  stacks,
}: {
  result: StackPicksResult;
  stack: StackControls;
  stacks: Stacks;
}) {
  const body = stackBody(result);
  const rows = body.kind === 'rows' ? result.rows : NO_ROWS;
  const player = useListPlayer(rows, (matchKey) => stack.setHeard(matchKey, true, false));
  const playing = player.current !== null;
  const { holdOrder } = stack;
  useEffect(() => {
    if (playing) holdOrder();
  }, [playing, holdOrder]);

  switch (body.kind) {
    case 'reading':
      return <Gathering title={readingText(result.status)} />;
    case 'nothing-in-common':
      return (
        <EmptyState
          title="Buyers of these releases don’t overlap yet."
          action={
            <span className="dh-stack-actions">
              <Button onClick={() => stack.setMode('lately')}>Try Lately</Button>
              <Button onClick={stack.read}>Read more buyers</Button>
            </span>
          }
        />
      );
    case 'nothing-recent':
      return (
        <EmptyState
          title="None of these buyers’ recent purchases are read yet."
          action={<Button onClick={() => stack.setMode('common-ground')}>Common ground</Button>}
        />
      );
    case 'filtered':
      return <EmptyState title="You already own or hid everything these buyers have in common." />;
    case 'rows':
      return (
        <>
          <Toolbar>
            <PlayThrough player={player} />
            {stack.reorder && (
              <Button variant="ghost" onClick={stack.reorder}>
                Re-sort
              </Button>
            )}
          </Toolbar>
          <RowList label={body.label}>
            {player.rows.map((row) => (
              <ReleaseRow
                key={row.matchKey}
                release={row}
                reason={viaText(row, result.counted, result.name)}
                sources={<MiniCovers covers={row.viaCovers} />}
                {...rowControls(row, player, stack, 'inline', { stacks, mute: stack.mute })}
              />
            ))}
          </RowList>
        </>
      );
  }
}

function Unreachable() {
  return (
    <EmptyState
      tone="error"
      title="Background worker unreachable"
      description="Try reloading the extension from your browser’s extensions page."
    />
  );
}
