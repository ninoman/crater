import { yearWords } from '../yearWords';
import type { CSSProperties } from 'react';
import type { SeasonCard, YourYearSlide } from '../../shared/wrapped';
import { genreName, monthName, plural } from '../format';
import { delay, Headline, Kicker, Line, Sleeve, SlideFrame } from '../ui';

const seasonLabel = (season: SeasonCard) =>
  season.name
    ? season.name.charAt(0).toUpperCase() + season.name.slice(1)
    : `${monthName(season.months[0], 'short')}–${monthName(season.months[1], 'short')}`;

export function YourYear({ slide, year }: { slide: YourYearSlide; year: number }) {
  const { name } = yearWords(year);
  const most = Math.max(1, ...slide.months.map((m) => m.buys));
  return (
    <SlideFrame
      look="glow"
      tone="paper"
      label={`Your ${name}, month by month`}
      year={year}
      covers={slide.covers}
    >
      <Kicker>Your {name}</Kicker>
      <Headline>
        {monthName(slide.busiestMonth)} was your busiest month:{' '}
        {plural(slide.months[slide.busiestMonth]?.buys ?? 0, 'buy', 'buys')}
      </Headline>
      <ol className="wr-months" aria-label="Buys per month">
        {slide.months.map((month, n) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: twelve fixed months
            key={n}
            className={
              n === slide.busiestMonth ? 'wr-months__bar wr-months__bar--top' : 'wr-months__bar'
            }
            style={{ ...delay(300 + n * 60), '--h': month.buys / most } as CSSProperties}
            aria-label={`${monthName(n)}: ${plural(month.buys, 'buy', 'buys')}`}
          >
            <span aria-hidden="true">{monthName(n, 'narrow')}</span>
          </li>
        ))}
      </ol>
      <Line at={1000}>
        Your longest run: {plural(slide.longestWeekRun, 'week', 'weeks')} in a row with a buy.
      </Line>
      {slide.seasons.length > 0 && (
        <ul className="wr-seasons">
          {slide.seasons.map((season, n) => (
            <li
              key={season.months[0]}
              className="wr-seasons__card wr-rise"
              style={delay(1300 + n * 150)}
            >
              {season.standout && (
                <Sleeve release={season.standout} className="wr-seasons__cover" />
              )}
              <b>{seasonLabel(season)}</b>
              <small>
                {(season.topGenre && genreName(season.topGenre)) ??
                  (season.buys === 0 ? 'quiet' : plural(season.buys, 'buy', 'buys'))}
              </small>
            </li>
          ))}
        </ul>
      )}
    </SlideFrame>
  );
}
