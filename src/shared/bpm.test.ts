import { expect, it } from 'vitest';
import { formatBpm } from './bpm';

it('shows a whole number until the tempo changes', () => {
  expect(formatBpm(127.98, 0)).toBe('128');
  expect(formatBpm(128, -3)).toBe('124.2');
  expect(formatBpm(128, 100)).toBe('256.0');
});
