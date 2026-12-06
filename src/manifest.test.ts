import { describe, expect, it } from 'vitest';
import { DEV_KEY } from './devKey';
import { manifestFor } from './manifest';

describe('manifestFor', () => {
  it('pins the Chrome ID with the dev key only in dev builds', () => {
    expect(manifestFor('chrome', true)).toMatchObject({ key: DEV_KEY });
    expect(manifestFor('chrome')).not.toHaveProperty('key');
  });

  it('never gives the Firefox build a key', () => {
    expect(manifestFor('firefox', true)).not.toHaveProperty('key');
  });

  it('asks for Wrapped cover art only as an optional host permission', () => {
    for (const browser of ['chrome', 'firefox'] as const) {
      const manifest = manifestFor(browser);
      expect(manifest).toMatchObject({ optional_host_permissions: ['https://f4.bcbits.com/*'] });
      expect(manifest).not.toMatchObject({
        host_permissions: expect.arrayContaining(['https://f4.bcbits.com/*']),
      });
    }
  });
});
