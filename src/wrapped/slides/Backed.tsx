import type { CSSProperties } from 'react';
import type { BackedSlide } from '../../shared/wrapped';
import { currencySymbol, formatMoney, plural } from '../format';
import { BigNumber, Crate, Headline, Kicker, Line, SlideFrame, Sticker } from '../ui';

const COINS = 18;

/** Coins land in a loose pile at the crate's mouth; a fixed scatter, so every play matches. */
const coinAt = (i: number) =>
  ({
    '--x': `${8 + ((i * 37) % 64)}cqw`,
    '--y': `${10 + ((i * 7) % 5) * 2 + Math.floor(i / 6) * 3}cqw`,
    '--r': `${((i * 53) % 60) - 30}deg`,
    '--d': 700 + i * 90,
  }) as CSSProperties;

export function Backed({ slide, year }: { slide: BackedSlide; year: number }) {
  const money = formatMoney(slide.spent);
  const symbol = currencySymbol(slide.spent.currency);
  return (
    <SlideFrame label="You backed the music" year={year} covers={slide.covers}>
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
      <div className="wr-coins" aria-hidden="true">
        {Array.from({ length: COINS }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed decoration
          <span key={i} className="wr-coin" style={coinAt(i)}>
            {symbol}
          </span>
        ))}
        <Crate stamp={slide.mostBacked.name} className="wr-coins__crate" />
        <Sticker tone="yellow" className="wr-backed__sticker" at={2200}>
          about {formatMoney(slide.reached)(slide.reached.amount)} reached them
        </Sticker>
      </div>
    </SlideFrame>
  );
}
