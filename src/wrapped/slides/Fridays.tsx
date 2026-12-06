import type { FridaysSlide } from '../../shared/wrapped';
import { formatCount, formatDay, plural, totalBuys } from '../format';
import { BigNumber, delay, Headline, Kicker, Line, SlideFrame, Sticker } from '../ui';

export function Fridays({ slide, year }: { slide: FridaysSlide; year: number }) {
  return (
    <SlideFrame tone="yellow" label="Bandcamp Fridays" year={year} covers={slide.covers}>
      <Kicker>Bandcamp Fridays</Kicker>
      <BigNumber value={totalBuys(slide.buys)} />
      <Headline at={400}>
        buys on {formatCount(slide.fridaysUsed)} of {formatCount(slide.fridays)} Fridays
      </Headline>
      {/* One calendar page per Friday of the year; the ones you bought on are torn off in ink. */}
      <ol className="wr-fridays" aria-hidden="true">
        {Array.from({ length: slide.fridays }, (_, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: one page per Friday
            key={i}
            className={
              i < slide.fridaysUsed ? 'wr-fridays__day wr-fridays__day--used' : 'wr-fridays__day'
            }
            style={delay(700 + i * 120)}
          >
            Fri
          </li>
        ))}
      </ol>
      <Line at={900}>
        Your biggest was {formatDay(slide.biggest.date)}:{' '}
        {plural(slide.biggest.buys, 'buy', 'buys')} in one day.
      </Line>
      <Sticker tone="orange" className="wr-fridays__sticker">
        more to the artists
      </Sticker>
    </SlideFrame>
  );
}
