import { yearWords } from '../yearWords';
import type { WishlistSlide, WrappedRelease } from '../../shared/wrapped';
import { backdropCovers } from '../backdropCovers';
import { formatCount, formatMonthYear } from '../format';
import { BigNumber, delay, Headline, Kicker, Line, Sleeve, SlideFrame, Sticker } from '../ui';

export function Wishlist({
  slide,
  year,
  yearCovers,
}: {
  slide: WishlistSlide;
  year: number;
  yearCovers: WrappedRelease[];
}) {
  const waiting = slide.longestWaiting;
  // The wall leaves out the record waiting in front; your buys fill in if nothing else is left.
  const others = backdropCovers(waiting ? [waiting.release] : [], slide.covers);
  const background = others.length > 0 ? others : backdropCovers([], yearCovers);
  return (
    <SlideFrame tone="paper" label="Your wishlist" year={year} covers={background}>
      <Kicker>Your wishlist</Kicker>
      <BigNumber size="lg" value={slide.adds} />
      <Headline at={400}>
        {slide.fromFollows > 0
          ? `wishes added, ${formatCount(slide.fromFollows)} of them from your follows`
          : `wishes added ${yearWords(year).inYear}`}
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
