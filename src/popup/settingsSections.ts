// What the Settings tab shows, in plain words. The raw settings live in shared/settings.ts.

import type { BooleanSetting, NumericSetting } from '../shared/settings';

export type SettingEntry =
  | { kind: 'number'; key: NumericSetting; label: string; description: string }
  | {
      kind: 'toggle';
      key: BooleanSetting;
      label: string;
      description: string;
      /** Shown only while this other toggle is on. */
      requires?: BooleanSetting;
    }
  /** The pace as one Normal / Fast choice. */
  | { kind: 'speed' }
  /** BPM of every track played, which needs access to the stream host (decisions §72). */
  | { kind: 'auto-bpm' }
  /** Lately re-reads on or off. */
  | { kind: 'lately-rescan' }
  /** Which track previews start on: most-bought or first (decisions §63). */
  | { kind: 'start-track' };

export interface SettingSection {
  title: string;
  entries: SettingEntry[];
}

// What you hear and see first; how Crater reads Bandcamp last.
export const MAIN_SECTIONS: SettingSection[] = [
  {
    title: 'Listening',
    entries: [
      { kind: 'start-track' },
      {
        kind: 'number',
        key: 'previewStartPercent',
        label: 'Skip into each track (%)',
        description:
          'Jump this far into each track of a recommendation, as a percent of its length, to get past slow intros. 0 plays from the start. Your own collection and wishlist always play from the start.',
      },
      {
        kind: 'number',
        key: 'heardAfterSeconds',
        label: 'Mark a track heard after (seconds)',
        description:
          'Seconds of listening, in Crater and in Bandcamp’s player. A short track counts once half of it has played. A release is heard once all its tracks are.',
      },
      { kind: 'auto-bpm' },
    ],
  },
  {
    title: 'On Bandcamp pages',
    entries: [
      {
        kind: 'toggle',
        key: 'pageBadges',
        label: 'Show badges next to releases',
        description:
          'Marks releases you own or wishlisted, and how many of your crate mates bought them.',
      },
      {
        kind: 'toggle',
        key: 'tagging',
        label: 'Tags',
        description:
          'Tag artists, labels and releases, and filter by tag. Off hides tags everywhere but keeps them. Reload open Bandcamp pages to apply.',
      },
      {
        kind: 'toggle',
        key: 'tagPrompt',
        label: 'Ask for tags when you wishlist',
        description: 'Opens the tag picker when you press Bandcamp’s heart.',
        requires: 'tagging',
      },
    ],
  },
  {
    title: 'Your recommendations',
    entries: [
      {
        kind: 'toggle',
        key: 'followingBoost',
        label: 'Favour artists and labels you follow',
        description: 'Their releases rank a little higher.',
      },
      {
        kind: 'toggle',
        key: 'ignoreCompilations',
        label: 'Skip compilations',
        description:
          "Various-artists comps say little about taste, so they don't count when matching you with other fans.",
      },
      {
        kind: 'toggle',
        key: 'labelClusterDownweight',
        label: "Don't let one label crowd your crate mates",
        description: 'Fans who mostly buy from one label count for less.',
      },
      {
        kind: 'number',
        key: 'deepCutMaxSupporters',
        label: 'Deep cuts: fewer owners than',
        description:
          'A release counts as a deep cut when fewer fans own it on Bandcamp. What counts as rare depends on the genre you dig in.',
      },
    ],
  },
  {
    title: 'Finding fans',
    entries: [
      { kind: 'speed' },
      {
        kind: 'toggle',
        key: 'seedFromCollection',
        label: 'Look at who else bought your music',
        description: 'After syncing your collection, also read who else bought those releases.',
      },
    ],
  },
];

export const ADVANCED_ENTRIES: SettingEntry[] = [
  {
    kind: 'number',
    key: 'dailyRequestBudget',
    label: 'Requests per day',
    description: 'Background reading pauses until tomorrow once it gets here.',
  },
  {
    kind: 'number',
    key: 'collectionCap',
    label: 'Purchases read per fan',
    description:
      'Newest first. Higher matches you on more of each fan’s collection but takes longer to read everyone.',
  },
  {
    kind: 'number',
    key: 'topCrateMatesK',
    label: 'Crate mates behind your picks',
    description:
      'How many of your closest crate mates shape For you and the page badges. Fewer is more focused, more is broader.',
  },
  { kind: 'lately-rescan' },
];

/** Every number in Advanced, so an error there can open the section. */
export const ADVANCED_KEYS: ReadonlySet<NumericSetting> = new Set(
  ADVANCED_ENTRIES.flatMap((entry) => (entry.kind === 'number' ? [entry.key] : [])),
);
