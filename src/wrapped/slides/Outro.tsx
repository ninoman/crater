import type { WrappedRelease } from '../../shared/wrapped';
import { bloomOrder, COLUMNS } from '../bloom';
import { formatCount } from '../format';
import { delay, Headline, Kicker, Line, Sleeve, SlideFrame } from '../ui';

const BLOOM_AT = 300;
const BLOOM_STEP = 90;
const BLOOM_MS = 800;

/** When the last corner has landed. */
const doneAt = (n: number) => BLOOM_AT + (n - 1) * BLOOM_STEP + BLOOM_MS;

/** The recap before the end card: the year's covers, a mosaic blooming from the middle. */
export function Outro({
  year,
  covers,
  buys,
}: {
  year: number;
  covers: WrappedRelease[];
  buys: number | null;
}) {
  const rank = bloomOrder(covers.length, COLUMNS);
  return (
    <SlideFrame tone="kraft" label={`That was ${year}`} year={year}>
      <Kicker>That was {year}</Kicker>
      <div className="wr-collage" aria-hidden="true">
        {covers.map((release, i) => (
          <span
            key={release.itemKey}
            className="wr-collage__tile"
            style={delay(BLOOM_AT + rank(i) * BLOOM_STEP)}
          >
            <Sleeve release={release} size={2} />
          </span>
        ))}
      </div>
      <Headline at={doneAt(covers.length) - 200}>
        {buys === null ? 'A crate full of records.' : `${formatCount(buys)} records in the crate.`}
      </Headline>
      <Line at={doneAt(covers.length) + 50}>Thank you for backing the music. Keep digging.</Line>
    </SlideFrame>
  );
}
