import { describe, expect, it } from 'vitest';
import { flag, formatCountdown, formatShare, formatWait, plural, totalBuys } from './format';

describe('wrapped format', () => {
  it('turns a country code into its flag', () => {
    expect(flag('de')).toBe('🇩🇪');
  });

  it('rounds shares and counts buys', () => {
    expect(formatShare(0.384)).toBe('38%');
    expect(totalBuys({ albums: 3, tracks: 4 })).toBe(7);
    expect(plural(1, 'buy', 'buys')).toBe('1 buy');
  });

  it('says the time left loosely', () => {
    expect(formatWait(30_000)).toBe('almost there');
    expect(formatWait(60_000)).toBe('about a minute');
    expect(formatWait(150_000)).toBe('about 3 min');
  });

  it('counts down in minutes and seconds', () => {
    expect(formatCountdown(102_000)).toBe('1:42');
    expect(formatCountdown(4_200)).toBe('0:05');
  });
});
