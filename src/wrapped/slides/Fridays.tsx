import type { FridaysSlide } from '../../shared/wrapped';
import { formatCount, formatDay, plural, totalBuys } from '../format';
import { BigNumber, delay, Headline, Kicker, Line, SlideFrame, Sticker } from '../ui';

const DAY_STEP = 120;
const ENTRANCE_MS = 800;

export function Fridays({ slide, year }: { slide: FridaysSlide; year: number }) {
  // The sticker comes last: after the final calendar page and the line below have landed.
  const done = Math.max(700 + slide.fridays * DAY_STEP, 900) + ENTRANCE_MS;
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
            style={delay(700 + i * DAY_STEP)}
          >
            Fri
          </li>
        ))}
      </ol>
      <Line at={900}>
        Your biggest was {formatDay(slide.biggest.date)}:{' '}
        {plural(slide.biggest.buys, 'buy', 'buys')} in one day.
      </Line>
      <Sticker tone="orange" className="wr-fridays__sticker" at={done}>
        more to the artists
      </Sticker>
    </SlideFrame>
  );
}
