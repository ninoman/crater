import { describe, expect, it } from 'vitest';
import type { WrappedRelease } from '../shared/wrapped';
import { backdropCovers } from './backdropCovers';

const release = (n: number): WrappedRelease => ({
  itemKey: `a${n}`,
  title: `Release ${n}`,
  artist: 'X',
  url: `https://x.bandcamp.com/album/${n}`,
  artId: n,
});
const keys = (releases: WrappedRelease[]) => releases.map((r) => r.itemKey);

describe('backdropCovers', () => {
  it('leaves out what the slide shows in front', () => {
    expect(keys(backdropCovers([release(1), release(2)], [release(1), release(3)]))).toEqual([
      'a3',
    ]);
  });

  it('takes the pools in order, each release once', () => {
    const covers = backdropCovers([release(1)], [release(4), release(2)], [release(2), release(5)]);
    expect(keys(covers)).toEqual(['a4', 'a2', 'a5']);
  });

  it('is empty when every cover is already in front', () => {
    expect(backdropCovers([release(1)], [release(1)])).toEqual([]);
  });
});
