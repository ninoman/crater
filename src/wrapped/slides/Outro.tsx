import type { CSSProperties } from 'react';
import type { WrappedRelease } from '../../shared/wrapped';
import { formatCount } from '../format';
import { delay, Headline, Kicker, Sleeve, SlideFrame } from '../ui';

/** A fixed tilt per tile, so the collage looks tossed but plays the same every time. */
const tilt = (i: number) => ({ '--r': `${((i * 47) % 13) - 6}deg` }) as CSSProperties;

/** The recap before the end card: the year's covers, tossed onto one table. */
export function Outro({
  year,
  covers,
  buys,
}: {
  year: number;
  covers: WrappedRelease[];
  buys: number | null;
}) {
  return (
    <SlideFrame tone="kraft" label={`That was ${year}`} year={year}>
      <Kicker>That was {year}</Kicker>
      <div className="wr-collage" aria-hidden="true">
        {covers.map((release, i) => (
          <span
            key={release.itemKey}
            className="wr-collage__tile"
            style={{ ...delay(200 + i * 110), ...tilt(i) }}
          >
            <Sleeve release={release} size={2} />
          </span>
        ))}
      </div>
      <Headline at={200 + covers.length * 110}>
        {buys === null ? 'A crate full of records.' : `${formatCount(buys)} records in the crate.`}
      </Headline>
    </SlideFrame>
  );
}
