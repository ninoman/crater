import type { YourSoundSlide } from '../../shared/wrapped';
import { formatShare, genreName } from '../format';
import { delay, Headline, Kicker, Line, SlideFrame } from '../ui';

export function YourSound({ slide, year }: { slide: YourSoundSlide; year: number }) {
  const [top] = slide.genres;
  if (!top) return null;
  const widest = top.share;
  return (
    <SlideFrame tone="teal" label="Your sound" year={year}>
      <Kicker>Your sound</Kicker>
      <Headline>
        {slide.lastYearTop && slide.lastYearTop !== top.name
          ? `From ${genreName(slide.lastYearTop)} to ${genreName(top.name)}`
          : `${genreName(top.name)}, again and again`}
      </Headline>
      <ul className="wr-genres">
        {slide.genres.map((genre, n) => (
          <li key={genre.name} className="wr-genres__row" style={delay(400 + n * 140)}>
            <span className="wr-genres__name">{genreName(genre.name)}</span>
            <span className="wr-genres__share">{formatShare(genre.share)}</span>
            <span
              className="wr-genres__bar"
              style={{ ...delay(400 + n * 140), inlineSize: `${(genre.share / widest) * 100}%` }}
            />
          </li>
        ))}
      </ul>
      {slide.subGenres.length > 0 && (
        <Line at={1200}>Deeper in: {slide.subGenres.map((g) => g.name).join(', ')}.</Line>
      )}
    </SlideFrame>
  );
}
