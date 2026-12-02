import { readBandHeader } from '../../bandcamp';
import { FollowRecorder, WishlistTagPrompt } from '../shared/TagPrompt';
import { BandcampPlays, usePageTracks } from './BandcampPlays';
import { useCurrentRelease } from './useCurrentRelease';

/**
 * What you can add from a release page: the release, with the heart, which opens the tag
 * picker, and the account selling it, with Follow, which is saved (decisions §21). Plays in
 * Bandcamp's player are recorded here too (§22), since this part never collapses.
 */
export function ReleaseTagPrompts() {
  const release = useCurrentRelease();
  const tracks = usePageTracks();
  // The sidebar shows the parser error.
  if (release.state !== 'ok') return null;

  const { item } = release.page;
  const header = readBandHeader(document);
  const account = {
    kind: 'band' as const,
    id: item.bandId,
    name: header?.name ?? item.artist,
    url: document.location.origin,
    imageId: null,
    location: header?.location ?? null,
  };
  return (
    <>
      <WishlistTagPrompt release={item} name={`${item.artist} – ${item.title}`} />
      <FollowRecorder account={account} />
      {tracks && <BandcampPlays preview={tracks} />}
    </>
  );
}
