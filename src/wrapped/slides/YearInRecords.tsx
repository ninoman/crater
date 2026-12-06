import type { YearInRecordsSlide } from '../../shared/wrapped';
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

const BLANKS = 4;

export function YearInRecords({ slide, year }: { slide: YearInRecordsSlide; year: number }) {
  const total = totalBuys(slide.buys);
  const last = slide.lastYear && totalBuys(slide.lastYear);
  return (
    <SlideFrame label="Your year in records" year={year}>
      <Kicker>Crater Wrapped {year}</Kicker>
      <Headline>A good year for digging</Headline>
      <BigNumber at={300} value={total} delayMs={900} />
      <Line>
        {plural(slide.buys.albums, 'release', 'releases')} and{' '}
        {plural(slide.buys.tracks, 'track', 'tracks')} into the crate
        {last !== null && `, ${total >= last ? 'up' : 'down'} from ${formatCount(last)} last year`}.
      </Line>
      <Sticker className="wr-year__sticker">
        {plural(slide.newArtists, 'new artist', 'new artists')}
      </Sticker>
      <div className="wr-year__scene">
        {Array.from({ length: BLANKS }, (_, i) => (
          // Blank sleeves behind the first buy, which drops in last and lands in front.
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed decoration
          <span key={i} className="wr-year__sleeve" style={delay(200 + i * 110, BLANKS - i)}>
            <span className={`wr-sleeve wr-sleeve--field wr-sleeve--f${i + 2}`} />
          </span>
        ))}
        <span className="wr-year__sleeve" style={delay(200 + BLANKS * 110, 0)}>
          <Sleeve release={slide.firstBuy} />
        </span>
        <Crate stamp={`First in: ${slide.firstBuy.title}`} className="wr-year__crate" />
      </div>
    </SlideFrame>
  );
}
