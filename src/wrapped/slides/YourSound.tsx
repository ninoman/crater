import type { GenreCount, YourSoundSlide } from '../../shared/wrapped';
import { formatCount, formatShare, genreName } from '../format';
import { delay, Headline, Kicker, Line, SlideFrame } from '../ui';

export function YourSound({ slide, year }: { slide: YourSoundSlide; year: number }) {
  // Sub-genres lead; Bandcamp's broad genre is the subtitle. No sub-genre known: the genres lead.
  const bars: GenreCount[] = slide.subGenres.length > 0 ? slide.subGenres : slide.genres;
  const [top] = bars;
  if (!top) return null;
  const [genre] = slide.genres;
  const widest = top.share;
  return (
    <SlideFrame tone="teal" label="Your sound" year={year} covers={slide.covers}>
      <Kicker>Your sound</Kicker>
      <Headline>
        {slide.lastYearTop && slide.lastYearTop !== top.name
          ? `From ${genreName(slide.lastYearTop)} to ${genreName(top.name)}`
          : `${genreName(top.name)}, again and again`}
      </Headline>
      {genre && bars !== slide.genres && (
        <Line at={250}>
          Mostly {genreName(genre.name)}, {formatShare(genre.share)} of the year.
        </Line>
      )}
      <ul className="wr-genres">
        {bars.map((g, n) => (
          <li key={g.name} className="wr-genres__row" style={delay(400 + n * 140)}>
            <span className="wr-genres__name">{genreName(g.name)}</span>
            <span className="wr-genres__share">{formatShare(g.share)}</span>
            <span
              className="wr-genres__bar"
              style={{ ...delay(400 + n * 140), inlineSize: `${(g.share / widest) * 100}%` }}
            />
          </li>
        ))}
      </ul>
      {bars !== slide.genres && (
        <Line at={1200}>
          From {formatCount(slide.coverage.tagged)} of your {formatCount(slide.coverage.buys)} buys
          with a sub-genre.
        </Line>
      )}
    </SlideFrame>
  );
}
