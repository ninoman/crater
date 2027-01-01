import { useState } from 'react';
import { useSettings } from '../hooks/useSettings';
import {
  DEFAULT_SETTINGS,
  type PreviewStartTrack,
  SETTING_LIMITS,
  type Settings,
} from '../shared/settings';
import { applySpeedPreset, type SpeedPreset, speedPresetOf } from '../shared/settingsPresets';
import {
  Button,
  Disclosure,
  EmptyState,
  NumberField,
  Segmented,
  type SegmentedOption,
  SettingRow,
  SettingsGroup,
  StatusDot,
  Toggle,
} from '../ui';
import { AutoBpmToggle } from './AutoBpmToggle';
import {
  ADVANCED_KEYS,
  ADVANCED_ENTRIES,
  MAIN_SECTIONS,
  type SettingEntry,
  type SettingSection,
} from './settingsSections';

type ReadyView = Extract<ReturnType<typeof useSettings>['view'], { state: 'ready' }>;
type SpeedChoice = SpeedPreset | 'custom';

const SPEED_OPTIONS: SegmentedOption<SpeedPreset>[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
];
const START_TRACK_OPTIONS: SegmentedOption<PreviewStartTrack>[] = [
  { value: 'most-bought', label: 'Most-bought track' },
  { value: 'first', label: 'First track' },
];
const CUSTOM_OPTION: SegmentedOption<SpeedChoice> = { value: 'custom', label: 'Custom' };

function SaveLine({ view }: { view: ReadyView }) {
  const { saveState, errors, dirty } = view;
  if (Object.keys(errors).length > 0)
    return <StatusDot tone="error">Fix the marked fields</StatusDot>;
  if (typeof saveState === 'object') {
    return <StatusDot tone="error">Couldn't save: {saveState.error}</StatusDot>;
  }
  if (saveState === 'saving') return <StatusDot tone="neutral">Saving…</StatusDot>;
  if (dirty) return <StatusDot tone="warning">Unsaved changes</StatusDot>;
  if (saveState === 'saved') return <StatusDot tone="ok">Saved</StatusDot>;
  return null;
}

interface EntryProps {
  entry: SettingEntry;
  view: ReadyView;
  setDraft: (next: Settings) => void;
}

function Entry({ entry, view, setDraft }: EntryProps) {
  const { draft, errors } = view;
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft({ ...draft, [key]: value });

  switch (entry.kind) {
    case 'number':
      return (
        <NumberField
          label={entry.label}
          description={entry.description}
          value={draft[entry.key]}
          onChange={(value) => set(entry.key, value)}
          error={errors[entry.key]}
          min={SETTING_LIMITS[entry.key].min}
          max={SETTING_LIMITS[entry.key].max}
        />
      );
    case 'toggle':
      if (entry.requires && !draft[entry.requires]) return null;
      return (
        <Toggle
          label={entry.label}
          description={entry.description}
          checked={draft[entry.key]}
          onChange={(checked) => set(entry.key, checked)}
        />
      );
    case 'auto-bpm':
      return <AutoBpmToggle />;
    case 'speed': {
      const current = speedPresetOf(draft);
      const options = current === 'custom' ? [...SPEED_OPTIONS, CUSTOM_OPTION] : SPEED_OPTIONS;
      return (
        <SettingRow
          label="Background speed"
          description="How long Crater waits between reads of Bandcamp. Slower is kinder to Bandcamp and still finishes, just later."
          group
        >
          {({ describedBy }) => (
            <Segmented<SpeedChoice>
              label="Background speed"
              options={options}
              value={current}
              describedBy={describedBy}
              onChange={(choice) =>
                choice !== 'custom' && setDraft(applySpeedPreset(draft, choice))
              }
            />
          )}
        </SettingRow>
      );
    }
    case 'start-track':
      return (
        <SettingRow
          label="Start previews on"
          description="For recommendations. Most-bought starts on the track fans bought most on its own, usually why the release was recommended. Your own collection and wishlist start on the first track."
          group
        >
          {({ describedBy }) => (
            <Segmented<PreviewStartTrack>
              label="Start previews on"
              options={START_TRACK_OPTIONS}
              value={draft.previewStartTrack}
              describedBy={describedBy}
              onChange={(choice) => set('previewStartTrack', choice)}
            />
          )}
        </SettingRow>
      );
    case 'lately-rescan':
      return (
        <Toggle
          label="Keep up with your Lately crate mates"
          description="Re-read the newest buys of your top Lately crate mates every week instead of every month."
          checked={draft.latelyRescanCrateMates > 0}
          onChange={(checked) =>
            set('latelyRescanCrateMates', checked ? DEFAULT_SETTINGS.latelyRescanCrateMates : 0)
          }
        />
      );
  }
}

function Section({ section, ...props }: { section: SettingSection } & Omit<EntryProps, 'entry'>) {
  return (
    <SettingsGroup title={section.title}>
      {section.entries.map((entry) => (
        <Entry key={entryKey(entry)} entry={entry} {...props} />
      ))}
    </SettingsGroup>
  );
}

const entryKey = (entry: SettingEntry) => ('key' in entry ? entry.key : entry.kind);

/** Listening and display settings up front, a few tuning numbers under Advanced. */
export function SettingsPanel() {
  const { view, setField, save, reset } = useSettings();
  const [advancedOpen, setAdvancedOpen] = useState(false);

  if (view.state === 'loading') return <EmptyState title="Loading settings…" />;
  if (view.state === 'error') {
    return <EmptyState tone="error" title="Couldn't load settings" description={view.error} />;
  }

  const { draft, errors, dirty, saveState } = view;
  const invalid = Object.keys(errors).length > 0;
  // A marked field must stay visible, or "Fix the marked fields" points at nothing.
  const advancedHasError = [...ADVANCED_KEYS].some((key) => errors[key]);
  const setDraft = (next: Settings) => {
    for (const key of Object.keys(next) as (keyof Settings)[]) {
      if (!Object.is(next[key], draft[key])) setField(key, next[key]);
    }
  };

  return (
    <form
      className="dh-settings"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {MAIN_SECTIONS.map((section) => (
        <Section key={section.title} section={section} view={view} setDraft={setDraft} />
      ))}
      <Disclosure
        summary="Advanced"
        open={advancedOpen || advancedHasError}
        onOpenChange={setAdvancedOpen}
      >
        {ADVANCED_ENTRIES.map((entry) => (
          <Entry key={entryKey(entry)} entry={entry} view={view} setDraft={setDraft} />
        ))}
      </Disclosure>
      <div className="dh-settings__footer">
        <span className="dh-settings__status">
          <SaveLine view={view} />
        </span>
        <Button variant="ghost" onClick={reset} disabled={saveState === 'saving'}>
          Reset
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={!dirty || invalid || saveState === 'saving'}
        >
          Save
        </Button>
      </div>
    </form>
  );
}
