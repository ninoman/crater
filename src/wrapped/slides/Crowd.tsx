import type { CrowdSlide } from '../../shared/wrapped';
import { formatCount } from '../format';
import { BigNumber, Headline, Kicker, Line, SlideFrame } from '../ui';

export function Crowd({ slide, year }: { slide: CrowdSlide; year: number }) {
  return (
    <SlideFrame label="The crowd you dig with" year={year}>
      <Kicker>The crowd you dig with</Kicker>
      <BigNumber value={slide.fans} />
      <Headline at={400}>fans read into your Crater</Headline>
      <Line at={700}>
        {formatCount(slide.collections)} collections flipped through, and{' '}
        {formatCount(slide.crateMates)} crate mates found among them.
      </Line>
    </SlideFrame>
  );
}
