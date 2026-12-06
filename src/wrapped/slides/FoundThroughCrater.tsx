import type { CSSProperties } from 'react';
import type { FoundThroughCraterSlide } from '../../shared/wrapped';
import { formatCount, plural } from '../format';
import { BigNumber, delay, Headline, Kicker, SlideFrame, Sticker } from '../ui';

export function FoundThroughCrater({
  slide,
  year,
}: {
  slide: FoundThroughCraterSlide;
  year: number;
}) {
  // A log scale, so a handful bought still shows next to thousands previewed.
  const width = (n: number) =>
    `${Math.max(4, (Math.log10(n + 1) / Math.log10(slide.previewed + 1)) * 100)}%`;
  const steps = [
    ['previewed', slide.previewed],
    ['wishlisted', slide.wishlisted],
    ['bought', slide.bought],
  ] as const;
  return (
    <SlideFrame label="Found through Crater" year={year} covers={slide.covers}>
      <Kicker>Found through Crater</Kicker>
      <BigNumber value={slide.previewed} />
      <Headline at={400}>releases previewed in Crater</Headline>
      <ol className="wr-funnel">
        {steps.map(([label, n], i) => (
          <li key={label} className="wr-funnel__step wr-rise" style={delay(800 + i * 300)}>
            <span
              className="wr-funnel__bar"
              style={{ ...delay(800 + i * 300), inlineSize: width(n) } as CSSProperties}
            />
            <span className="wr-funnel__label">
              {formatCount(n)} {label}
            </span>
          </li>
        ))}
      </ol>
      <Sticker className="wr-found__sticker" at={1900}>
        {plural(slide.bought, 'find', 'finds')} kept
      </Sticker>
    </SlideFrame>
  );
}
