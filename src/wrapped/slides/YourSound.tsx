import { yearWords } from '../yearWords';
import type { GenreCount, YourSoundSlide } from '../../shared/wrapped';
import { formatCount, formatShare, genreName } from '../format';
import { delay, Headline, Kicker, Line, SlideFrame } from '../ui';

// One row at a time: its name rises in, its bar fills, then the next row starts.
const ROW_MS = 450;
const ROW_SLOT = 340;
const BAR_AFTER = 150;
const BAR_MS = 700;

export function YourSound({ slide, year }: { slide: YourSoundSlide; year: number }) {
  // Sub-genres lead; Bandcamp's broad genre is the subtitle. No sub-genre known: the genres lead.
  const bars: GenreCount[] = slide.subGenres.length > 0 ? slide.subGenres : slide.genres;
  const [top] = bars;
  if (!top) return null;
  const [genre] = slide.genres;
  const widest = top.share;
  const rowAt = (n: number) => ROW_MS + n * ROW_SLOT;
  return (
    <SlideFrame look="glow" tone="teal" label="Your sound" year={year} covers={slide.covers}>
      <Kicker>Your sound</Kicker>
      <Headline>
        {slide.lastYearTop && slide.lastYearTop !== top.name
          ? `From ${genreName(slide.lastYearTop)} to ${genreName(top.name)}`
          : `${genreName(top.name)}, again and again`}
      </Headline>
      {genre && bars !== slide.genres && (
        <Line at={250}>
          Mostly {genreName(genre.name)}, {formatShare(genre.share)} of{' '}
          {yearWords(year).over ? year : 'the year'}.
        </Line>
      )}
      <ul className="wr-genres">
        {bars.map((g, n) => (
          <li key={g.name} className="wr-genres__row wr-rise" style={delay(rowAt(n))}>
            <span className="wr-genres__name">{genreName(g.name)}</span>
            <span className="wr-genres__share">{formatShare(g.share)}</span>
            <span
              className="wr-genres__bar"
              style={{
                ...delay(rowAt(n) + BAR_AFTER),
                inlineSize: `${(g.share / widest) * 100}%`,
              }}
            />
          </li>
        ))}
      </ul>
      {bars !== slide.genres && (
        <Line at={rowAt(bars.length - 1) + BAR_AFTER + BAR_MS}>
          From {formatCount(slide.coverage.tagged)} of your {formatCount(slide.coverage.buys)} buys
          with a sub-genre.
        </Line>
      )}
    </SlideFrame>
  );
}
