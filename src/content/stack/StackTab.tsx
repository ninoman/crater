import { type ReactNode, useEffect } from 'react';
import type { ItemKey } from '../../bandcamp';
import { useListPlayer } from '../../hooks/useListPlayer';
import { useStoredFlag } from '../../hooks/useStoredFlag';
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
  Segmented,
  Toolbar,
  ToolbarGroup,
  VirtualRowList,
} from '../../ui';
import { Gathering } from '../release/Gathering';
import { AllHeard } from '../shared/AllHeard';
import { HideHeardToggle, PlayThrough, rowControls } from '../shared/RowControls';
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

/** The Stack tab (decisions §36): the picker, then the active stack's releases and picks. */
export function StackTab({ stacks, release, visible, notices }: StackTabProps) {
  const tagging = useTagging();
  const { view, activeId } = stacks;

  if (view.state === 'loading') return <Gathering title="Loading your stacks…" />;
  if (view.state === 'error') return <Unreachable />;

  const picker = (
    <StackPicker
      stacks={view.stacks}
      activeId={activeId}
      tagging={tagging}
      onPick={stacks.setActive}
      onNew={() => (release ? void stacks.create([release.itemKey]) : stacks.setActive(null))}
      onRename={(id, name) => void stacks.rename(id, name)}
      onDelete={(id) => void stacks.remove(id)}
      onDuplicate={(id) => void stacks.duplicate(id)}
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
  const [hideHeard, setHideHeard] = useStoredFlag('hideHeard.stacks', false);
  const stack = useStack(stackId, visible, hideHeard);
  const { view } = stack;
  const { setActive } = stacks;
  useEffect(() => {
    if (view.state === 'gone') setActive(null);
  }, [view.state, setActive]);

  switch (view.state) {
    case 'loading':
    case 'gone':
      return <Gathering title="Loading stack…" />;
    case 'error':
      return <Unreachable />;
    case 'ready': {
      const { result } = view;
      const inStack = release && result.releases.some((r) => r.itemKey === release.itemKey);
      return (
        <>
          <StackBar result={result} stack={stack}>
            <HideHeardToggle checked={hideHeard} onChange={setHideHeard} />
          </StackBar>
          <StackHeader result={result} notices={notices} onRead={stack.read} />
          <StackBodyView
            result={result}
            stack={stack}
            stacks={stacks}
            docked={release === null}
            onShowHeard={hideHeard ? () => setHideHeard(false) : null}
            // Tag stacks grow with their tag; a release already in the stack has nothing to add.
            onAddRelease={
              release && result.kind === 'own' && !inStack
                ? () => void stacks.add([release.itemKey], stackId)
                : undefined
            }
          />
        </>
      );
    }
  }
}

function StackBar({
  result,
  stack,
  children,
}: {
  result: StackPicksResult;
  stack: StackControls;
  children: ReactNode;
}) {
  return (
    <div className="dh-stack-bar">
      <StackReleases
        releases={result.releases}
        summary={builtText(result)}
        onRemove={result.kind === 'own' ? stack.removeRelease : null}
      />
      {children}
      <Segmented
        label="Rank picks by"
        options={MODES}
        value={result.mode}
        onChange={stack.setMode}
      />
    </div>
  );
}

function StackHeader({
  result,
  notices,
  onRead,
}: {
  result: StackPicksResult;
  notices: readonly NoticeItem[];
  onRead: () => void;
}) {
  const { status } = result;
  const total = status.ready + status.reading + status.unread;
  const reading = status.reading > 0;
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
  onShowHeard,
  onAddRelease,
  docked,
}: {
  result: StackPicksResult;
  stack: StackControls;
  stacks: Stacks;
  /** Set while "Hide heard" is on, for an empty list to offer turning it off. */
  onShowHeard: (() => void) | null;
  /** Adds the page's release. Left out, there's no button. */
  onAddRelease?: () => void;
  docked: boolean;
}) {
  const add = onAddRelease && (
    <Button variant="ghost" onClick={onAddRelease}>
      + Add this release
    </Button>
  );
  const body = (
    <StackBodyContent
      result={result}
      stack={stack}
      stacks={stacks}
      onShowHeard={onShowHeard}
      add={add}
      docked={docked}
    />
  );
  // With rows it sits in the toolbar beside Play all; otherwise on its own line.
  return add && stackBody(result).kind !== 'rows' ? (
    <>
      <div className="dh-stack-addline">{add}</div>
      {body}
    </>
  ) : (
    body
  );
}

function StackBodyContent({
  result,
  stack,
  stacks,
  onShowHeard,
  add,
  docked,
}: {
  result: StackPicksResult;
  stack: StackControls;
  stacks: Stacks;
  onShowHeard: (() => void) | null;
  add: ReactNode;
  docked: boolean;
}) {
  const body = stackBody(result);
  const rows = body.kind === 'rows' ? result.rows : NO_ROWS;
  const player = useListPlayer(rows, (matchKey) => stack.setHeard(matchKey, true, false), {
    id: `stack:${result.stackId}`,
    actions: stack,
    docked,
  });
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
    case 'one-release':
      return (
        <EmptyState
          title="Add another release to find what their buyers share."
          description={
            result.kind === 'tag'
              ? `This stack follows the tag “${result.name}”: tag more releases with it.`
              : 'Use Add to stack from a release’s ⋯ menu, or select releases in your collection.'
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
      // Hide heard may be what emptied it; turned off, an owned-or-hidden list says so below.
      if (onShowHeard) return <AllHeard onShowHeard={onShowHeard} />;
      return <EmptyState title="You already own or hid everything these buyers have in common." />;
    case 'rows':
      return (
        <>
          <Toolbar>
            {add}
            <ToolbarGroup>
              {stack.reorder && (
                <Button variant="ghost" onClick={stack.reorder}>
                  Re-sort
                </Button>
              )}
              <PlayThrough player={player} />
            </ToolbarGroup>
          </Toolbar>
          <VirtualRowList
            label={body.label}
            rows={player.rows}
            keyOf={(row) => row.matchKey}
            activeKey={player.current}
          >
            {(row) => (
              <ReleaseRow
                key={row.matchKey}
                release={row}
                reason={viaText(row, result.counted, result.name)}
                sources={<MiniCovers covers={row.viaCovers} />}
                {...rowControls(row, player, stack, docked ? 'docked' : 'inline', {
                  stacks,
                  mute: stack.mute,
                })}
              />
            )}
          </VirtualRowList>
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
