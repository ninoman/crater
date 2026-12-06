import type { FoundThroughCraterSlide } from '../../shared/wrapped';
import { formatCount, plural } from '../format';
import { BigNumber, Headline, Kicker, Line, SlideFrame, Sticker } from '../ui';

export function FoundThroughCrater({
  slide,
  year,
}: {
  slide: FoundThroughCraterSlide;
  year: number;
}) {
  return (
    <SlideFrame label="Found through Crater" year={year}>
      <Kicker>Found through Crater</Kicker>
      <BigNumber value={slide.previewed} />
      <Headline at={400}>releases previewed in Crater</Headline>
      <Line at={700}>
        You bought {formatCount(slide.bought)} and wishlisted {formatCount(slide.wishlisted)} after
        hearing them here first.
      </Line>
      <Sticker className="wr-found__sticker">{plural(slide.bought, 'find', 'finds')} kept</Sticker>
    </SlideFrame>
  );
}
