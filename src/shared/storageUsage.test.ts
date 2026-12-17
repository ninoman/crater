import { describe, expect, it } from 'vitest';
import { formatBytes } from './storageUsage';

describe('formatBytes', () => {
  it('picks the largest unit under 1,000 and keeps one decimal below 100', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(999)).toBe('999 B');
    expect(formatBytes(1500)).toBe('1.5 KB');
    expect(formatBytes(250_000_000)).toBe('250 MB');
    expect(formatBytes(3_210_000_000)).toBe('3.2 GB');
  });
});
