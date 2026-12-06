import type { WishlistSlide } from '../../shared/wrapped';
import { formatCount, formatMonthYear } from '../format';
import { BigNumber, delay, Headline, Kicker, Line, Sleeve, SlideFrame, Sticker } from '../ui';

export function Wishlist({ slide, year }: { slide: WishlistSlide; year: number }) {
  const waiting = slide.longestWaiting;
  return (
    <SlideFrame tone="paper" label="Your wishlist" year={year} covers={slide.covers}>
      <Kicker>Your wishlist</Kicker>
      <BigNumber size="lg" value={slide.adds} />
      <Headline at={400}>
        {slide.fromFollows > 0
          ? `wishes added, ${formatCount(slide.fromFollows)} of them from your follows`
          : 'wishes added this year'}
      </Headline>
      {waiting && (
        <div className="wr-waiting wr-rise" style={delay(800)}>
          <Sleeve release={waiting.release} className="wr-waiting__cover" />
          <Sticker tone="orange" className="wr-waiting__sticker" at={1500}>
            waiting since {formatMonthYear(waiting.since)}
          </Sticker>
        </div>
      )}
      {waiting && (
        <Line at={1000}>
          Still waiting: {waiting.release.title} by {waiting.release.artist}.
        </Line>
      )}
    </SlideFrame>
  );
}
