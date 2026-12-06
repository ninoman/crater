import { describe, expect, it } from 'vitest';
import { flag, formatShare, plural, totalBuys } from './format';

describe('wrapped format', () => {
  it('turns a country code into its flag', () => {
    expect(flag('de')).toBe('🇩🇪');
  });

  it('rounds shares and counts buys', () => {
    expect(formatShare(0.384)).toBe('38%');
    expect(totalBuys({ albums: 3, tracks: 4 })).toBe(7);
    expect(plural(1, 'buy', 'buys')).toBe('1 buy');
  });
});
