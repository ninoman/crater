import { describe, expect, it } from 'vitest';
import { asksForTags, DEFAULT_SETTINGS, sanitizeSettings, validateSettings } from './settings';

describe('asksForTags', () => {
  it('opens the picker only while tags and the prompt are both on', () => {
    expect(asksForTags({ tagging: true, tagPrompt: true })).toBe(true);
    expect(asksForTags({ tagging: false, tagPrompt: true })).toBe(false);
    expect(asksForTags({ tagging: true, tagPrompt: false })).toBe(false);
  });
});

describe('validateSettings', () => {
  it('accepts the defaults', () => {
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual({});
  });

  it('rejects fractions, out-of-range values and inverted pairs', () => {
    expect(
      validateSettings({
        ...DEFAULT_SETTINGS,
        paceMinMs: 500,
        collectionCap: 200.5,
      }),
    ).toEqual({
      paceMinMs: 'Between 1000 and 60000',
      collectionCap: 'Enter a whole number',
    });
    expect(validateSettings({ ...DEFAULT_SETTINGS, paceMinMs: 4000, paceMaxMs: 3000 })).toEqual({
      paceMaxMs: 'At least the minimum pace',
    });
  });
});

describe('heardAfterSeconds', () => {
  it('defaults to 30 and allows 1 to 60', () => {
    expect(DEFAULT_SETTINGS.heardAfterSeconds).toBe(30);
    for (const heardAfterSeconds of [1, 5, 60]) {
      expect(validateSettings({ ...DEFAULT_SETTINGS, heardAfterSeconds })).toEqual({});
    }
    for (const heardAfterSeconds of [0, 61]) {
      expect(validateSettings({ ...DEFAULT_SETTINGS, heardAfterSeconds })).toEqual({
        heardAfterSeconds: 'Between 1 and 60',
      });
    }
    expect(sanitizeSettings({ heardAfterSeconds: 90 }).heardAfterSeconds).toBe(30);
  });
});

describe('sanitizeSettings', () => {
  it('fills in defaults for anything missing', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    // Saved before the setting existed: tags stay on.
    expect(sanitizeSettings({ tagPrompt: false }).tagging).toBe(true);
    expect(sanitizeSettings({ tagging: false }).tagging).toBe(false);
    expect(sanitizeSettings({ topCrateMatesK: 50 })).toEqual({
      ...DEFAULT_SETTINGS,
      topCrateMatesK: 50,
    });
  });

  it('drops values of the wrong type or out of range', () => {
    expect(
      sanitizeSettings({
        topCrateMatesK: '50',
        dailyRequestBudget: -1,
        labelClusterDownweight: false,
      }),
    ).toEqual({ ...DEFAULT_SETTINGS, labelClusterDownweight: false });
  });

  it('ignores settings that are gone, and drops them on the next save', () => {
    const stored = {
      ...DEFAULT_SETTINGS,
      collectionBatchSize: 50,
      latelyHalfLifeMonths: 3,
      followNotifications: true,
    };
    expect(sanitizeSettings(stored)).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps a known preview start track and resets an unknown one', () => {
    expect(sanitizeSettings({ previewStartTrack: 'first' }).previewStartTrack).toBe('first');
    expect(sanitizeSettings({ previewStartTrack: 'loudest' }).previewStartTrack).toBe(
      'most-bought',
    );
  });

  it('keeps values saved under their names from before the crate mates rename', () => {
    expect(sanitizeSettings({ topTwinsK: 50, latelyRescanTwins: 10 })).toEqual({
      ...DEFAULT_SETTINGS,
      topCrateMatesK: 50,
      latelyRescanCrateMates: 10,
    });
  });

  it('falls back to all defaults when a kept value clashes with a reset one', () => {
    // paceMaxMs resets to 3000, which is below the stored minimum.
    expect(sanitizeSettings({ paceMinMs: 5000, paceMaxMs: 'x' })).toEqual(DEFAULT_SETTINGS);
  });
});
