import { describe, expect, it, vi } from 'vitest';
import type { ItemKey, ReleasePreview } from '../../bandcamp';
import type { WrappedRelease } from '../../shared/wrapped';
import { getWrappedAudio } from './audio';

const release = (n: number): WrappedRelease => ({
  itemKey: `a${n}` as ItemKey,
  title: `R${n}`,
  artist: 'X',
  url: `https://x.bandcamp.com/album/r${n}`,
  artId: null,
});

const preview = (...keys: string[]): ReleasePreview => ({
  matchKey: null,
  trackCount: keys.length,
  startIndex: 0,
  tracks: keys.map((key) => ({
    itemKey: key as ItemKey,
    title: key,
    duration: 200,
    streamUrl: `https://stream/${key}`,
  })),
});

describe('getWrappedAudio', () => {
  it("plays the first release's pick", async () => {
    const audio = await getWrappedAudio(async () => preview('t1', 't2'), [release(1)], []);
    expect(audio).toMatchObject({
      status: 'ready',
      trackKey: 't1',
      streamUrl: 'https://stream/t1',
    });
  });

  it('moves to the next release when one fails to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const read = vi
      .fn<(url: string) => Promise<ReleasePreview>>()
      .mockRejectedValueOnce(new Error('404'))
      .mockResolvedValueOnce(preview('t9'));
    const audio = await getWrappedAudio(read, [release(1), release(2)], []);
    expect(audio).toMatchObject({ status: 'ready', trackKey: 't9', release: release(2) });
  });

  it('prefers an unplayed release, and replays only when all were played', async () => {
    const read = async (url: string) => (url.endsWith('r1') ? preview('t1') : preview('t2'));
    expect(await getWrappedAudio(read, [release(1), release(2)], ['t1'])).toMatchObject({
      trackKey: 't2',
    });
    expect(await getWrappedAudio(read, [release(1), release(2)], ['t1', 't2'])).toMatchObject({
      trackKey: 't1',
    });
  });

  it('answers none when nothing streams', async () => {
    expect(await getWrappedAudio(async () => preview(), [release(1)], [])).toEqual({
      status: 'none',
    });
    expect(await getWrappedAudio(async () => preview('t1'), [], [])).toEqual({ status: 'none' });
  });
});
