import type { BackedSlide } from '../../shared/wrapped';
import { formatMoney, plural } from '../format';
import { BigNumber, Headline, Kicker, Line, SlideFrame, Sticker } from '../ui';

export function Backed({ slide, year }: { slide: BackedSlide; year: number }) {
  const money = formatMoney(slide.spent);
  return (
    <SlideFrame tone="kraft" label="You backed the music" year={year}>
      <Kicker>You backed the music</Kicker>
      <BigNumber at={200} value={slide.spent.amount} format={money} delayMs={600} />
      <Headline at={500}>
        spent on {plural(slide.artistsBacked, 'artist', 'artists')} and{' '}
        {plural(slide.labelsBacked, 'label', 'labels')}
      </Headline>
      <Line at={800}>
        Most of it went to {slide.mostBacked.name}
        {slide.fridays &&
          `, and ${formatMoney(slide.fridays)(slide.fridays.amount)} landed on Bandcamp Fridays`}
        .
      </Line>
      <Sticker tone="ink" className="wr-backed__sticker" at={1600}>
        about {formatMoney(slide.reached)(slide.reached.amount)} reached them
      </Sticker>
    </SlideFrame>
  );
}
