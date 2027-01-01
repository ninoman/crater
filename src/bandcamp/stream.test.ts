import { expect, it } from 'vitest';
import { streamPartRequest } from './stream';

const URL = 'https://t4.bcbits.com/stream/abc/mp3-128/1?token=x';

const range = (duration: number, part: 0 | 1 | 2) =>
  new Headers(streamPartRequest(URL, duration, part).init.headers).get('Range');

it('asks for 15 seconds around a quarter, half and three quarters of the track', () => {
  // 16,000 bytes a second.
  expect(range(400, 0)).toBe('bytes=1480000-1719999');
  expect(range(400, 1)).toBe('bytes=3080000-3319999');
  expect(range(400, 2)).toBe('bytes=4680000-4919999');
});

it('stays inside a short track', () => {
  expect(range(20, 0)).toBe('bytes=0-239999');
  expect(range(20, 2)).toBe('bytes=80000-319999');
  expect(range(8, 1)).toBe('bytes=0-239999');
});

it('sends no cookies and only reads Bandcamp streams', () => {
  expect(streamPartRequest(URL, 400, 0).init.credentials).toBe('omit');
  expect(() => streamPartRequest('https://example.com/stream', 400, 0)).toThrow('Not a Bandcamp');
});
