// Resolves a Wrapped slide's music to a stream (decisions §44), through the preview reader.

import type { ReleasePreview } from '../../bandcamp';
import { pickWrappedTrack, trackKey } from '../../scoring/wrapped/audio';
import type { WrappedRelease } from '../../shared/wrapped';
import type { WrappedAudio } from '../../shared/wrappedAudio';

/**
 * The first of `releases` (best first) with a track the story hasn't played (`avoid`). When every
 * streaming release was used up, e.g. the closer's reprise, its pick plays again. A release that
 * fails to load is skipped; none streaming answers `none`.
 */
export async function getWrappedAudio(
  readPreview: (url: string) => Promise<ReleasePreview>,
  releases: readonly WrappedRelease[],
  avoid: readonly string[],
): Promise<WrappedAudio> {
  const used = new Set(avoid);
  let reprise: WrappedAudio | null = null;
  for (const release of releases) {
    const preview = await readPreview(release.url).catch((error: unknown) => {
      console.warn('crater: no Wrapped audio from', release.url, error);
      return null;
    });
    if (!preview || preview.tracks.length === 0) continue;
    const index = pickWrappedTrack(preview.tracks, preview.startIndex, release.url, used);
    if (index !== null) return ready(release, preview, index);
    reprise ??= ready(release, preview, preview.startIndex);
  }
  return reprise ?? { status: 'none' };
}

function ready(release: WrappedRelease, preview: ReleasePreview, index: number): WrappedAudio {
  const track = preview.tracks[index];
  if (!track) return { status: 'none' };
  return {
    status: 'ready',
    release,
    trackKey: trackKey(track, release.url, index),
    title: track.title,
    streamUrl: track.streamUrl,
    duration: track.duration,
  };
}
