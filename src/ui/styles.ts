// All UI CSS as one string, so the same styles go into shadow roots and the popup document.
// Add each new component's stylesheet here.

import audioPlayer from './AudioPlayer.css?inline';
import badge from './Badge.css?inline';
import base from './base.css?inline';
import button from './Button.css?inline';
import card from './Card.css?inline';
import checkbox from './Checkbox.css?inline';
import chip from './Chip.css?inline';
import confirmDialog from './ConfirmDialog.css?inline';
import cover from './Cover.css?inline';
import disclosure from './Disclosure.css?inline';
import dragHandle from './DragHandle.css?inline';
import dock from './Dock.css?inline';
import emptyState from './EmptyState.css?inline';
import field from './Field.css?inline';
import identity from './Identity.css?inline';
import heardBadge from './HeardBadge.css?inline';
import infoHint from './InfoHint.css?inline';
import inlineProgress from './InlineProgress.css?inline';
import loadMore from './LoadMore.css?inline';
import menu from './Menu.css?inline';
import miniCovers from './MiniCovers.css?inline';
import notice from './Notice.css?inline';
import nowPlaying from './NowPlaying.css?inline';
import panel from './Panel.css?inline';
import playQueueBar from './PlayQueueBar.css?inline';
import playableCover from './PlayableCover.css?inline';
import progress from './Progress.css?inline';
import textField from './TextField.css?inline';
import releaseRow from './ReleaseRow.css?inline';
import row from './Row.css?inline';
import searchField from './SearchField.css?inline';
import sectionHeading from './SectionHeading.css?inline';
import segmented from './Segmented.css?inline';
import settingsGroup from './SettingsGroup.css?inline';
import select from './Select.css?inline';
import skeleton from './Skeleton.css?inline';
import sortableCardGrid from './SortableCardGrid.css?inline';
import stat from './Stat.css?inline';
import statusDot from './StatusDot.css?inline';
import table from './Table.css?inline';
import tagPicker from './TagPicker.css?inline';
import tabs from './Tabs.css?inline';
import toast from './Toast.css?inline';
import tokens from './tokens.css?inline';
import toolbar from './Toolbar.css?inline';
import tempoControl from './TempoControl.css?inline';
import trackBpm from './TrackBpm.css?inline';
import tempoFader from './TempoFader.css?inline';
import tooltip from './Tooltip.css?inline';
import working from './WorkingState.css?inline';
import wrappedTokens from './wrappedTokens.css?inline';

export const uiStyles = [
  tokens,
  wrappedTokens,
  base,
  button,
  panel,
  tabs,
  emptyState,
  stat,
  statusDot,
  badge,
  cover,
  playableCover,
  audioPlayer,
  notice,
  nowPlaying,
  progress,
  inlineProgress,
  row,
  card,
  dragHandle,
  sortableCardGrid,
  releaseRow,
  table,
  searchField,
  identity,
  tooltip,
  infoHint,
  field,
  confirmDialog,
  chip,
  checkbox,
  tagPicker,
  segmented,
  tempoFader,
  tempoControl,
  trackBpm,
  settingsGroup,
  select,
  textField,
  miniCovers,
  skeleton,
  working,
  sectionHeading,
  disclosure,
  dock,
  loadMore,
  menu,
  heardBadge,
  playQueueBar,
  toolbar,
  toast,
].join('\n');

/** Adds the UI stylesheet to a document or shadow root. */
export function injectStyles(root: Document | ShadowRoot, extra = ''): void {
  const style = document.createElement('style');
  style.textContent = uiStyles + extra;
  (root instanceof Document ? root.head : root).append(style);
}
