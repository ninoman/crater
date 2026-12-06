import { describe, expect, it } from 'vitest';
import {
  CALLOUT_GAP_MS,
  flagFromSearch,
  freshPromo,
  popupEntry,
  promoFor,
  shouldShowCallout,
  wrappedSeason,
} from './wrappedEntry';

describe('flagFromSearch', () => {
  it('turns Wrapped on with ?wrapped=1 and off with ?wrapped=0', () => {
    expect(flagFromSearch('?wrapped=1')).toBe(true);
    expect(flagFromSearch('?from=menubar&wrapped=0')).toBe(false);
  });

  it('leaves the flag alone when the URL does not say', () => {
    expect(flagFromSearch('')).toBeNull();
    expect(flagFromSearch('?wrapped=yes')).toBeNull();
  });
});

describe('wrappedSeason', () => {
  it('runs through December for that year, live', () => {
    expect(wrappedSeason(new Date(2026, 11, 1))).toEqual({ year: 2026, final: false });
    expect(wrappedSeason(new Date(2026, 11, 31, 23, 59))).toEqual({ year: 2026, final: false });
  });

  it('is the final cut of last year through 31 January', () => {
    expect(wrappedSeason(new Date(2027, 0, 1))).toEqual({ year: 2026, final: true });
    expect(wrappedSeason(new Date(2027, 0, 31, 23, 59))).toEqual({ year: 2026, final: true });
  });

  it('is gone from 1 February until the next December', () => {
    expect(wrappedSeason(new Date(2027, 1, 1))).toBeNull();
    expect(wrappedSeason(new Date(2027, 10, 30))).toBeNull();
  });
});

describe('promoFor', () => {
  it("starts a new season's promotion over", () => {
    const old = { ...freshPromo(2025), viewedAt: 1, calloutShows: 3 };
    expect(promoFor(old, 2026)).toEqual(freshPromo(2026));
    expect(promoFor(old, 2025)).toBe(old);
    expect(promoFor(null, 2026)).toEqual(freshPromo(2026));
  });
});

describe('popupEntry', () => {
  it('promotes with the badge and card until the story is opened or the card dismissed', () => {
    expect(popupEntry(freshPromo(2026)).promoted).toBe(true);
    expect(popupEntry({ ...freshPromo(2026), viewedAt: 5 }).promoted).toBe(false);
    expect(popupEntry({ ...freshPromo(2026), cardDismissed: true }).promoted).toBe(false);
  });
});

describe('shouldShowCallout', () => {
  const now = 10 * CALLOUT_GAP_MS;

  it('shows until the story is opened', () => {
    expect(shouldShowCallout(freshPromo(2026), now)).toBe(true);
    expect(shouldShowCallout({ ...freshPromo(2026), viewedAt: now - 1 }, now)).toBe(false);
  });

  it('shows at most three times a season', () => {
    expect(shouldShowCallout({ ...freshPromo(2026), calloutShows: 2 }, now)).toBe(true);
    expect(shouldShowCallout({ ...freshPromo(2026), calloutShows: 3 }, now)).toBe(false);
  });

  it('waits the fixed gap after Not now', () => {
    const promo = { ...freshPromo(2026), calloutNotNowAt: now - CALLOUT_GAP_MS + 1 };
    expect(shouldShowCallout(promo, now)).toBe(false);
    expect(shouldShowCallout({ ...promo, calloutNotNowAt: now - CALLOUT_GAP_MS }, now)).toBe(true);
  });
});
