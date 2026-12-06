import type { WrappedRelease } from '../../shared/wrapped';
import { Sleeve } from './Sleeve';

const TILES = 28;

/**
 * The slide's covers as a tilted wall drifting behind the stat, under a scrim of the slide's
 * colour so the type stays readable. Few covers repeat to fill it.
 */
export function CoverWall({ covers }: { covers: WrappedRelease[] }) {
  if (covers.length === 0) return null;
  return (
    <>
      <div className="wr-wall" aria-hidden="true">
        {Array.from({ length: TILES }, (_, i) => {
          const release = covers[(i * 7 + Math.floor(i / 4)) % covers.length] as WrappedRelease;
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed tiles; a release repeats
          return <Sleeve key={i} release={release} size={2} />;
        })}
      </div>
      <div className="wr-scrim" aria-hidden="true" />
    </>
  );
}
