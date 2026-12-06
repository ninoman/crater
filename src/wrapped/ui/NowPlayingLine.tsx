import { TruncatedText } from '../../ui';

/**
 * The track under the story, small in the header: "Title — Artist" on one line, cut with an
 * ellipsis when long. Its bars dance while it sounds and rest while muted or paused.
 */
export function NowPlayingLine({
  title,
  artist,
  muted,
}: {
  title: string;
  artist: string;
  muted: boolean;
}) {
  return (
    <p className="wr-playing" data-muted={muted || undefined}>
      <span className="wr-playing__bars" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="dh-visually-hidden">Now playing: </span>
      {/* Keyed so a crossfade fades the new name in. */}
      <TruncatedText key={`${title}|${artist}`} className="wr-playing__name">
        {title} — {artist}
      </TruncatedText>
    </p>
  );
}
