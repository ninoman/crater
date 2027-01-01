import { yearWords } from '../yearWords';
import { type CSSProperties, useState } from 'react';
import type { TopArtistsSlide } from '../../shared/wrapped';
import { backedCounts } from '../format';
import { type Point, scatter } from '../scatter';
import { Kicker, Line, RankList, Sleeve, SlideFrame, Title } from '../ui';

const PILE = 9;
// Where a cover's top-left corner may land, in cqw: the pile's width and height less one cover.
const SPREAD_X = 66;
const SPREAD_Y = 20;

/** A cover tossed onto the pile: a fresh spot and tilt each play, landing one by one. */
const tossed = (p: Point, i: number) =>
  ({
    '--x': `${p.x - 3}cqw`,
    '--y': `${p.y}cqw`,
    '--r': `${(((p.x * 7 + p.y * 13) % 30) - 15).toFixed(1)}deg`,
    '--d': 1100 + i * 180,
  }) as CSSProperties;

export function TopArtists({ slide, year }: { slide: TopArtistsSlide; year: number }) {
  const [top, ...rest] = slide.artists;
  const pile = slide.artists.flatMap((artist) => artist.covers).slice(0, PILE);
  const [spots] = useState(() => scatter(PILE, SPREAD_X, SPREAD_Y, Math.random));
  if (!top) return null;
  return (
    <SlideFrame look="glow" label="Your most-bought artists" year={year} covers={slide.covers}>
      <Kicker>Your most-bought artist</Kicker>
      <Title at={200}>{top.name}</Title>
      <Line at={400}>
        {backedCounts(top)} {yearWords(year).inYear}
      </Line>
      {rest.length > 0 && (
        <RankList
          at={700}
          start={2}
          items={rest.map((artist) => ({
            key: artist.name,
            name: artist.name,
            detail: backedCounts(artist),
          }))}
        />
      )}
      <div className="wr-pile" aria-hidden="true">
        {pile.map((release, i) => (
          <span
            key={release.itemKey}
            className="wr-pile__cover"
            style={tossed(spots[i] as Point, i)}
          >
            <Sleeve release={release} size={2} />
          </span>
        ))}
      </div>
    </SlideFrame>
  );
}
