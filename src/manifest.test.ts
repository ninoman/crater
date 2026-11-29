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
});
