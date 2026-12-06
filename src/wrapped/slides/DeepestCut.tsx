import type { DeepestCutSlide } from '../../shared/wrapped';
import { formatCount, formatShare } from '../format';
import { Ambient, Kicker, Line, Sleeve, SlideFrame, Sticker, Title } from '../ui';

export function DeepestCut({ slide, year }: { slide: DeepestCutSlide; year: number }) {
  return (
    <SlideFrame
      label="Your deepest cut"
      year={year}
      covers={slide.covers}
      backdrop={<Ambient release={slide.release} />}
    >
      <Kicker>Your deepest cut</Kicker>
      <div className="wr-hero">
        <Sleeve release={slide.release} className="wr-pull" />
        {/* Lands once the title and lines have risen in, as the slide's punchline. */}
        <Sticker tone="orange" className="wr-hero__sticker" at={2200}>
          {slide.owners === 1 ? 'the only owner' : `one of ${formatCount(slide.owners)} owners`}
        </Sticker>
      </div>
      <Title at={700}>{slide.release.title}</Title>
      <Line at={800}>by {slide.release.artist}</Line>
      <Line at={1000}>
        {formatShare(slide.rareShare)} of your buys had fewer than 50 owners today.
      </Line>
    </SlideFrame>
  );
}
