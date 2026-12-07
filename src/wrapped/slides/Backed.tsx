import type { CSSProperties } from 'react';
import type { BackedSlide } from '../../shared/wrapped';
import { currencySymbol, formatMoney, plural } from '../format';
import { BigNumber, Crate, Headline, Kicker, Line, SlideFrame, Sticker } from '../ui';

const COINS = 36;
const PER_LAYER = 8;

/**
 * Coins fill the crate in layers, each landing a little higher than the last, so the pile grows
 * into a heap over the rim, highest in the middle. A fixed scatter, so every play matches.
 */
const coinAt = (i: number) => {
  const x = 7 + ((i * 37) % 66);
  const mound = (1 - Math.abs(x - 40) / 36) * 5;
  return {
    '--x': `${x}cqw`,
    '--y': `${12 + Math.floor(i / PER_LAYER) * 2.6 + ((i * 7) % 3) * 0.8 + mound}cqw`,
    '--r': `${((i * 53) % 36) - 18}deg`,
    '--d': 700 + i * 70,
  } as CSSProperties;
};

export function Backed({ slide, year }: { slide: BackedSlide; year: number }) {
  const money = formatMoney(slide.spent);
  // One symbol per currency you paid in, taken in turn.
  const symbols = [
    ...new Set([slide.spent, ...slide.byCurrency.map((c) => c.spent)].map((m) => m.currency)),
  ].map(currencySymbol);
  return (
    <SlideFrame
      tone="yellow"
      look="sunshine"
      label="You backed the music"
      year={year}
      covers={slide.covers}
    >
      {/* Wording by the maintainer, 2026-12-07: money going back into the music, not spent on it. */}
      <Kicker>You put</Kicker>
      <BigNumber at={200} value={slide.spent.amount} format={money} delayMs={600} />
      <Headline at={500}>back into the music</Headline>
      <Line at={700}>
        {plural(slide.artistsBacked, 'artist', 'artists')} ·{' '}
        {plural(slide.labelsBacked, 'label', 'labels')}
      </Line>
      {slide.fridays && (
        <Line at={850}>
          {formatMoney(slide.fridays)(slide.fridays.amount)} of it landed on Bandcamp Fridays.
        </Line>
      )}
      <div className="wr-coins" aria-hidden="true">
        {Array.from({ length: COINS }, (_, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed decoration
            key={i}
            className="wr-coin"
            style={
              { ...coinAt(i), '--len': symbols[i % symbols.length]?.length ?? 1 } as CSSProperties
            }
          >
            <span className="wr-coin__sign">{symbols[i % symbols.length]}</span>
          </span>
        ))}
        <Crate className="wr-coins__crate" />
        <Sticker tone="yellow" className="wr-backed__sticker" at={2200}>
          about {formatMoney(slide.reached)(slide.reached.amount)} reached them
        </Sticker>
      </div>
    </SlideFrame>
  );
}
