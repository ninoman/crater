import { yearWords } from '../yearWords';
import type { CSSProperties } from 'react';
import { fanImageUrl } from '../../bandcamp';
import type { CrateMateSlide, WrappedRelease } from '../../shared/wrapped';
import { backdropCovers } from '../backdropCovers';
import { BigNumber, Crate, delay, Kicker, Line, Sleeve, SlideFrame } from '../ui';

const MAX_SLEEVES = 5;

/**
 * Where each shared sleeve stands in the crate: side by side, leaning out a little from the
 * middle, all within the crate's walls.
 */
const standing = (i: number, n: number) => {
  const offset = i - (n - 1) / 2;
  return {
    '--x': `${offset * 11.5}cqw`,
    '--y': `${Math.abs(offset) * 1.5}cqw`,
    '--r': `${offset * 2}deg`,
  };
};

export function CrateMate({
  slide,
  year,
  yearCovers,
}: {
  slide: CrateMateSlide;
  year: number;
  yearCovers: WrappedRelease[];
}) {
  const { fan } = slide;
  const shared = slide.covers.slice(0, MAX_SLEEVES);
  // Behind the crate: more shared records, then your other buys, never one already in the crate.
  const background = backdropCovers(shared, slide.moreShared, slide.covers, yearCovers);
  return (
    <SlideFrame
      look="drift"
      tone="teal"
      label="Crate mate of the year"
      year={year}
      covers={background}
    >
      <Kicker>Your crate mate of the year</Kicker>
      <div className="wr-mate wr-rise" style={delay(150)}>
        {fan.imageId ? (
          <img className="wr-mate__avatar" src={fanImageUrl(fan.imageId, 2)} alt="" />
        ) : (
          <span className="wr-mate__avatar wr-mate__avatar--empty" aria-hidden="true">
            {fan.name.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="wr-mate__names">
          <span className="wr-mate__name">{fan.name}</span>
          <span className="wr-mate__username">@{fan.username}</span>
        </span>
      </div>
      <div className="wr-mates" aria-hidden="true">
        {shared.map((release, i) => (
          <span
            key={release.itemKey}
            className="wr-mates__shared"
            style={{ ...delay(900 + i * 160), ...standing(i, shared.length) } as CSSProperties}
          >
            <Sleeve release={release} />
          </span>
        ))}
        {/* One crate you share: the same records sit in both collections. */}
        <Crate stamp={`You & ${fan.name}`} className="wr-mates__crate" />
      </div>
      <BigNumber size="lg" at={600} value={slide.shared} delayMs={1200} />
      <Line at={900}>releases you both bought {yearWords(year).inYear}.</Line>
    </SlideFrame>
  );
}
