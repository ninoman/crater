import type { TopArtistsSlide } from '../../shared/wrapped';
import { plural } from '../format';
import { Kicker, Line, RankList, SlideFrame, Title } from '../ui';

export function TopArtists({ slide, year }: { slide: TopArtistsSlide; year: number }) {
  const [top, ...rest] = slide.artists;
  if (!top) return null;
  return (
    <SlideFrame label="Your most-bought artists" year={year} covers={slide.covers}>
      <Kicker>Your most-bought artist</Kicker>
      <Title at={200}>{top.name}</Title>
      <Line at={400}>{plural(top.buys, 'buy', 'buys')} this year</Line>
      {rest.length > 0 && (
        <RankList
          at={700}
          start={2}
          items={rest.map((artist) => ({
            key: artist.name,
            name: artist.name,
            detail: plural(artist.buys, 'buy', 'buys'),
          }))}
        />
      )}
    </SlideFrame>
  );
}
