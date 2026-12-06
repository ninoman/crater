import type { WrappedRelease } from '../../shared/wrapped';
import { Sleeve } from './Sleeve';

const SLOTS = 3;

/** A few big covers floating slowly off the edges: a quieter cousin of the cover wall. */
export function CoverDrift({ covers }: { covers: WrappedRelease[] }) {
  if (covers.length === 0) return null;
  return (
    <>
      <div className="wr-drift" aria-hidden="true">
        {covers.slice(0, SLOTS).map((release) => (
          <span key={release.itemKey} className="wr-drift__cover">
            <Sleeve release={release} size={2} />
          </span>
        ))}
      </div>
      <div className="wr-scrim" aria-hidden="true" />
    </>
  );
}
