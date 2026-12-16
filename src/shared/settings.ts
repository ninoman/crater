// User-adjustable settings. Stored in chrome.storage.local; everything else lives in IndexedDB.

/** Which track a release preview starts on (decisions §63). */
export type PreviewStartTrack = 'most-bought' | 'first';
export const PREVIEW_START_TRACKS: readonly PreviewStartTrack[] = ['most-bought', 'first'];

export interface Settings {
  /** Random delay between scanner requests, in ms, before the adaptive pace scales it. */
  paceMinMs: number;
  paceMaxMs: number;
  dailyRequestBudget: number;
  /** Max collection items fetched per fan (newest first). */
  collectionCap: number;
  topCrateMatesK: number;
  labelClusterDownweight: boolean;
  /** Leave compilations out of crate mate overlap and down-weight them as picks (decisions §17). */
  ignoreCompilations: boolean;
  /** How many of the top lately crate mates get their newest purchases re-read more often. 0 turns it off. */
  latelyRescanCrateMates: number;
  /** Queue your own releases' supporters after each sync of your collection (decisions §5). */
  seedFromCollection: boolean;
  /** "owned" / "wishlist" / "3 crate mates" next to release links on Bandcamp pages (decisions §15). */
  pageBadges: boolean;
  /** Tags on follows and releases. Off hides them everywhere but keeps them (decisions §31). */
  tagging: boolean;
  /** Open the tag picker when you wishlist a release on its page (decisions §21). */
  tagPrompt: boolean;
  /** Releases from artists and labels you follow score a little higher (decisions §16). */
  followingBoost: boolean;
  /** Releases with more Bandcamp owners than this are not deep cuts (decisions §18). */
  deepCutMaxSupporters: number;
  /** Preview tracks start this far in, as a percent of their length, to skip slow intros. */
  previewStartPercent: number;
  previewStartTrack: PreviewStartTrack;
  /** Seconds of listening to a track before it counts as heard (decisions §40). */
  heardAfterSeconds: number;
}

export const DEFAULT_SETTINGS: Settings = {
  // Fast by default so results show up quickly; the adaptive pace backs off if Bandcamp objects.
  paceMinMs: 1000,
  paceMaxMs: 2000,
  dailyRequestBudget: 30_000,
  collectionCap: 2000,
  topCrateMatesK: 30,
  labelClusterDownweight: true,
  ignoreCompilations: true,
  latelyRescanCrateMates: 25,
  seedFromCollection: true,
  pageBadges: false,
  tagging: true,
  tagPrompt: true,
  followingBoost: true,
  // Underground electronic runs small; what counts as rare depends on the genre you dig in.
  deepCutMaxSupporters: 15,
  previewStartPercent: 0,
  previewStartTrack: 'most-bought',
  heardAfterSeconds: 30,
};

/** Whether a heart should open the tag picker: only while tags are on at all. */
export function asksForTags(settings: Pick<Settings, 'tagging' | 'tagPrompt'>): boolean {
  return settings.tagging && settings.tagPrompt;
}

export type NumericSetting = {
  [K in keyof Settings]: Settings[K] extends number ? K : never;
}[keyof Settings];

export type BooleanSetting = {
  [K in keyof Settings]: Settings[K] extends boolean ? K : never;
}[keyof Settings];

/**
 * Allowed range of each number. The pace floor keeps the scanner polite whatever is typed.
 */
export const SETTING_LIMITS: Record<NumericSetting, { min: number; max: number }> = {
  paceMinMs: { min: 1000, max: 60_000 },
  paceMaxMs: { min: 1000, max: 120_000 },
  dailyRequestBudget: { min: 0, max: 50_000 },
  collectionCap: { min: 100, max: 10_000 },
  topCrateMatesK: { min: 5, max: 200 },
  latelyRescanCrateMates: { min: 0, max: 200 },
  deepCutMaxSupporters: { min: 5, max: 1000 },
  previewStartPercent: { min: 0, max: 90 },
  heardAfterSeconds: { min: 1, max: 60 },
};

export type SettingsErrors = Partial<Record<keyof Settings, string>>;

/** Checks a whole settings object. Empty when it's fine to save. */
export function validateSettings(settings: Settings): SettingsErrors {
  const errors: SettingsErrors = {};
  for (const [key, { min, max }] of Object.entries(SETTING_LIMITS) as [
    NumericSetting,
    { min: number; max: number },
  ][]) {
    const value = settings[key];
    if (!Number.isInteger(value)) errors[key] = 'Enter a whole number';
    else if (value < min || value > max) errors[key] = `Between ${min} and ${max}`;
  }
  if (!errors.paceMaxMs && settings.paceMaxMs < settings.paceMinMs) {
    errors.paceMaxMs = 'At least the minimum pace';
  }
  return errors;
}

/** Settings saved before a rename, by their old name (decisions §20). */
const RENAMED_SETTINGS: Readonly<Record<string, keyof Settings>> = {
  topTwinsK: 'topCrateMatesK',
  latelyRescanTwins: 'latelyRescanCrateMates',
};

function withCurrentNames(stored: Record<string, unknown>): Record<string, unknown> {
  const renamed = { ...stored };
  for (const [old, current] of Object.entries(RENAMED_SETTINGS)) {
    if (!(current in renamed) && old in renamed) renamed[current] = renamed[old];
  }
  return renamed;
}

/** Stored values that are missing, of the wrong type or out of range fall back to the default. */
export function sanitizeSettings(stored: unknown): Settings {
  const raw = withCurrentNames(
    typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {},
  );
  const merged = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const value = raw[key];
    if (typeof value === typeof DEFAULT_SETTINGS[key]) Object.assign(merged, { [key]: value });
  }
  if (!PREVIEW_START_TRACKS.includes(merged.previewStartTrack)) {
    merged.previewStartTrack = DEFAULT_SETTINGS.previewStartTrack;
  }
  const errors = validateSettings(merged);
  for (const key of Object.keys(errors) as (keyof Settings)[]) {
    Object.assign(merged, { [key]: DEFAULT_SETTINGS[key] });
  }
  // Resetting one side of a pair can leave it out of order with the other, kept side.
  return Object.keys(validateSettings(merged)).length === 0 ? merged : { ...DEFAULT_SETTINGS };
}

const STORAGE_KEY = 'settings';

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return sanitizeSettings(stored[STORAGE_KEY]);
}

/** Saves a full, valid settings object. Throws if it isn't valid, so callers validate first. */
export async function saveSettings(settings: Settings): Promise<Settings> {
  const errors = validateSettings(settings);
  if (Object.keys(errors).length > 0) {
    throw new Error(`Invalid settings: ${Object.keys(errors).join(', ')}`);
  }
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
  return settings;
}

export async function resetSettings(): Promise<Settings> {
  await chrome.storage.local.remove(STORAGE_KEY);
  return { ...DEFAULT_SETTINGS };
}
