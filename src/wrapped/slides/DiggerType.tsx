import { yearWords } from '../yearWords';
import type { CSSProperties } from 'react';
import type { DiggerType as Type, DiggerTypeSlide, WrappedRelease } from '../../shared/wrapped';
import { formatShare } from '../format';
import { Headline, Kicker, Line, Sleeve, SlideFrame, Title } from '../ui';

/** Each archetype's name and the sentence that explains it, around the share that decided it. */
export const DIGGER_TYPES: Record<
  Type,
  { name: string; why: (share: string, year: string) => string }
> = {
  'deep-digger': {
    name: 'Deep digger',
    why: (share) => `${share} of your buys had fewer than 50 owners.`,
  },
  'label-loyalist': {
    name: 'Label loyalist',
    why: (share) => `${share} of your buys came from your top labels.`,
  },
  'friday-hunter': {
    name: 'Friday hunter',
    why: (share) => `${share} of your buys landed on Bandcamp Fridays.`,
  },
  'early-bird': {
    name: 'Early bird',
    why: (share) => `You were among the first buyers on ${share} of your buys.`,
  },
  omnivore: {
    name: 'Omnivore',
    why: (share, year) => `No genre took more than ${share} of your ${year}.`,
  },
  collector: {
    name: 'Collector',
    why: () => 'A steady hand: a bit of everything, all year round.',
  },
};

/**
 * Where cover i of n ends on the ring, clockwise from the top like months on a clock. They start
 * as one stack at the top, first cover uppermost, and roll out together.
 */
const onRing = (i: number, n: number) =>
  ({ '--a': `${(360 / n) * i}deg`, '--i': i, '--z': n - i, '--d': 700 }) as CSSProperties;

export function DiggerType({
  slide,
  year,
  yearCovers,
}: {
  slide: DiggerTypeSlide;
  year: number;
  yearCovers: WrappedRelease[];
}) {
  const type = DIGGER_TYPES[slide.type];
  const words = yearWords(year);
  const ring = yearCovers.length > 0 ? yearCovers : slide.covers;
  return (
    <SlideFrame
      look="glow"
      tone="yellow"
      label="Your digger type"
      year={year}
      covers={slide.covers}
    >
      <Kicker>Your digger type</Kicker>
      <Headline at={200}>{words.over ? `In ${year}` : 'This year'} you were a</Headline>
      <Title at={600}>{type.name}</Title>
      <Line at={1000}>{type.why(formatShare(slide.share), words.name)}</Line>
      {/* The year's covers open out into a ring, all year round. */}
      <div className="wr-ring" aria-hidden="true">
        {ring.map((release, i) => (
          <span key={release.itemKey} className="wr-ring__cover" style={onRing(i, ring.length)}>
            <Sleeve release={release} size={2} />
          </span>
        ))}
        <p className="wr-ring__year">{year}</p>
      </div>
    </SlideFrame>
  );
}
