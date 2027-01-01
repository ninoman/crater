import { yearWords } from '../yearWords';
import type { WrappedRelease, YearInRecordsSlide } from '../../shared/wrapped';
import { formatCount, plural, totalBuys } from '../format';
import {
  BigNumber,
  Crate,
  delay,
  Headline,
  Kicker,
  Line,
  Sleeve,
  SlideFrame,
  Sticker,
} from '../ui';

// Eight records in the crate: seven of the year's covers behind the first buy.
const BLANKS = 7;
const DROP_STEP = 170;

export function YearInRecords({
  slide,
  year,
  yearCovers,
}: {
  slide: YearInRecordsSlide;
  year: number;
  yearCovers: WrappedRelease[];
}) {
  const words = yearWords(year);
  const total = totalBuys(slide.buys);
  const last = slide.lastYear && totalBuys(slide.lastYear);
  // The slide has a few covers of its own; the rest of the year's fill the crate up.
  const others = [...slide.covers, ...yearCovers].filter(
    (r, i, all) =>
      r.itemKey !== slide.firstBuy.itemKey && all.findIndex((o) => o.itemKey === r.itemKey) === i,
  );
  return (
    <SlideFrame
      look="midnight"
      label={`Your ${words.name} in records`}
      year={year}
      covers={slide.covers}
    >
      <Kicker>Crater Wrapped {year}</Kicker>
      <Headline>A good year for digging</Headline>
      <BigNumber at={300} value={total} delayMs={900} />
      <Line>
        {plural(slide.buys.albums, 'release', 'releases')} and{' '}
        {plural(slide.buys.tracks, 'track', 'tracks')} into the crate
        {last !== null &&
          `, ${total >= last ? 'up' : 'down'} from ${formatCount(last)} ${words.lastYear}`}
        .
      </Line>
      <Sticker className="wr-year__sticker">
        {plural(slide.newArtists, 'new artist', 'new artists')}
      </Sticker>
      <div className="wr-year__scene">
        {Array.from({ length: BLANKS }, (_, i) => {
          // The year's covers fill the crate behind the first buy, which drops in last, in front.
          const release = others[i];
          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed slots
              key={i}
              className="wr-year__sleeve"
              style={delay(200 + i * DROP_STEP, BLANKS - i)}
            >
              {release ? (
                <Sleeve release={release} size={2} />
              ) : (
                <span className={`wr-sleeve wr-sleeve--field wr-sleeve--f${i + 2}`} />
              )}
            </span>
          );
        })}
        <span className="wr-year__sleeve" style={delay(200 + BLANKS * DROP_STEP, 0)}>
          <Sleeve release={slide.firstBuy} />
        </span>
        <Crate className="wr-year__crate" />
      </div>
    </SlideFrame>
  );
}
