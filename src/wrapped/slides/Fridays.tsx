import type { FridaysSlide } from '../../shared/wrapped';
import { formatCount, formatDay, plural, totalBuys } from '../format';
import { BigNumber, Headline, Kicker, Line, SlideFrame, Sticker } from '../ui';

export function Fridays({ slide, year }: { slide: FridaysSlide; year: number }) {
  return (
    <SlideFrame tone="yellow" label="Bandcamp Fridays" year={year}>
      <Kicker>Bandcamp Fridays</Kicker>
      <BigNumber value={totalBuys(slide.buys)} />
      <Headline at={400}>
        buys on {formatCount(slide.fridaysUsed)} of {formatCount(slide.fridays)} Fridays
      </Headline>
      <Line at={700}>
        Your biggest was {formatDay(slide.biggest.date)}:{' '}
        {plural(slide.biggest.buys, 'buy', 'buys')} in one day.
      </Line>
      <Sticker tone="orange" className="wr-fridays__sticker">
        more to the artists
      </Sticker>
    </SlideFrame>
  );
}
