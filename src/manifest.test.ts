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

  it('asks for unlimited storage, so a big database never hits a quota (decisions §68)', () => {
    for (const browser of ['chrome', 'firefox'] as const) {
      expect(manifestFor(browser)).toMatchObject({
        permissions: expect.arrayContaining(['unlimitedStorage']),
      });
    }
  });

  it('asks for no notifications permission (decisions §64)', () => {
    for (const browser of ['chrome', 'firefox'] as const) {
      expect(JSON.stringify(manifestFor(browser))).not.toContain('notifications');
    }
  });

  it('asks for Wrapped cover art and music only as optional host permissions', () => {
    const bcbits = ['https://f4.bcbits.com/*', 'https://t4.bcbits.com/*'];
    for (const browser of ['chrome', 'firefox'] as const) {
      const manifest = manifestFor(browser);
      expect(manifest).toMatchObject({ optional_host_permissions: bcbits });
      for (const origin of bcbits) {
        expect(manifest).not.toMatchObject({
          host_permissions: expect.arrayContaining([origin]),
        });
      }
    }
  });
});
