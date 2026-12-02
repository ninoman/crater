import { useMemo } from 'react';
import { parseReleasePreview, type ReleasePreview } from '../../bandcamp';
import { useBandcampPlays } from '../../hooks/useBandcampPlays';

/** Records plays of the page's release in Bandcamp's own player as heard. Renders nothing. */
export function BandcampPlays({ preview }: { preview: ReleasePreview }) {
  useBandcampPlays(preview);
  return null;
}

/** The page's tracks, read once. Null when they can't be: the sidebar shows parser errors. */
export function usePageTracks(): ReleasePreview | null {
  return useMemo(() => {
    try {
      return parseReleasePreview(document.documentElement.outerHTML);
    } catch {
      return null;
    }
  }, []);
}
