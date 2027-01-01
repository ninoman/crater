// What every recommended row and list shares: preview through the list's player, heard, hide,
// the bar that plays the list through, the inline player, and the switch that hides heard rows
// (decisions §22).

import { isAlbumKey } from '../../bandcamp';
import type { ListPlayer, ListPlayerRow } from '../../hooks/useListPlayer';
import type { RowActions } from '../../hooks/rowActions';
import type { RowStackMenu } from '../../hooks/stacksContext';
import { AudioPlayer, Checkbox, PlayQueueBar, type ReleaseRowProps } from '../../ui';
import { hideScopeNames, hideTargetFor } from './hideTargets';
import { previewPlayerState } from './previewPlayerState';
import { HeartTagPrompt } from './TagPrompt';
import { PlayerActions } from './PlayerActions';
import { PlayerTempoButton } from './PlayerTempo';
import { stackMenuItems } from './stackMenu';

type RowControlProps = Pick<
  ReleaseRowProps,
  | 'previewing'
  | 'paused'
  | 'preview'
  | 'previewControls'
  | 'onPreview'
  | 'heard'
  | 'onHeardChange'
  | 'hideScopes'
  | 'onHide'
  | 'wishlist'
  | 'cart'
  | 'moreItems'
>;

/**
 * A row's preview, heard and hide props, wired to its list's player and actions. `placement`
 * says where the player shows: under the playing row (the release sidebar's narrow lists), or in
 * the page's docked player (the profile).
 */
export function rowControls(
  row: ListPlayerRow,
  player: ListPlayer,
  actions: RowActions,
  placement: 'inline' | 'docked',
  /** The row menu's stack entries; null leaves them out. */
  stack: RowStackMenu | null = null,
): RowControlProps {
  const previewing = player.current === row.matchKey;
  return {
    previewing,
    paused: player.view.state === 'ready' && !player.view.playing,
    preview: placement === 'inline' && previewing && (
      <ListAudioPlayer player={player} row={row} actions={actions} />
    ),
    previewControls: placement === 'inline' && previewing && <PlayerTempoButton />,
    onPreview: (open) => (open ? player.play(row.matchKey) : player.stop()),
    heard: row.heard,
    onHeardChange: (heard) => actions.setHeard(row.matchKey, heard, true),
    hideScopes: hideScopeNames(row.hide),
    onHide: (scope) => {
      const target = hideTargetFor(row, scope);
      if (!target) return;
      player.hidden(target);
      actions.hide(target);
    },
    wishlist: {
      heart: actions.wishlist.heart(row.matchKey),
      onToggle: (anchor) =>
        actions.wishlist.toggle(
          {
            rowKey: row.matchKey,
            url: row.url,
            release: { itemKey: row.matchKey, albumKey: null },
            name: nameOf(row),
          },
          anchor,
        ),
      // The row hosts its player's track picker too, so it stays up while the row is mounted.
      tagPicker: actions.wishlist.prompt?.rowKey === row.matchKey && (
        <HeartTagPrompt prompt={actions.wishlist.prompt} close={actions.wishlist.closePrompt} />
      ),
    },
    cart: {
      line: actions.cart.line(row.matchKey),
      onToggle: () => actions.cart.toggle(row.matchKey, row.url),
    },
    moreItems: stack
      ? stackMenuItems({
          matchKey: row.matchKey,
          hide: row.hide,
          stacks: stack.stacks.view.state === 'ready' ? stack.stacks.view.stacks : [],
          active: stack.stacks.active,
          add: (stackId) => void stack.stacks.add([row.matchKey], stackId),
          create: () => void stack.stacks.create([row.matchKey]),
          mute: () => stack.mute(row.matchKey),
        })
      : [],
  };
}

function ListAudioPlayer({
  player,
  row,
  actions,
}: {
  player: ListPlayer;
  row: ListPlayerRow;
  actions: RowActions;
}) {
  return (
    <AudioPlayer
      state={previewPlayerState(player.view)}
      label={nameOf(row)}
      album={isAlbumKey(row.matchKey)}
      onToggle={player.toggle}
      onSeek={player.seek}
      onPreviousTrack={player.previousTrack}
      onNextTrack={player.nextTrack}
      actions={
        // The row right above has the release's heart and cart.
        <PlayerActions
          view={player.view}
          release={row}
          hearts={actions.wishlist}
          cart={actions.cart}
          forRelease={false}
        />
      }
    />
  );
}

function nameOf(row: ListPlayerRow): string {
  return `${row.artist} – ${row.title}`;
}

/** Play all, or the queue's controls while it plays. */
export function PlayThrough({ player }: { player: ListPlayer }) {
  return (
    <PlayQueueBar
      position={player.position}
      total={player.total}
      playing={player.view.state === 'ready' && player.view.playing}
      onPlayAll={player.playAll}
      onToggle={player.toggle}
      onPrevious={player.previous}
      onNext={player.next}
      onStop={player.stop}
    />
  );
}

/** Leaves heard releases out of the list. Shown in every state, so an emptied list can undo it. */
export function HideHeardToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (hideHeard: boolean) => void;
}) {
  return <Checkbox label="Hide heard" checked={checked} onChange={onChange} />;
}
