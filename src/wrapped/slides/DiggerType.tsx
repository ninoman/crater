import type { DiggerType as Type, DiggerTypeSlide } from '../../shared/wrapped';
import { formatShare } from '../format';
import { Headline, Kicker, Line, SlideFrame, Sticker, Title } from '../ui';

/** Each archetype's name and the sentence that explains it, around the share that decided it. */
export const DIGGER_TYPES: Record<Type, { name: string; why: (share: string) => string }> = {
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
    why: (share) => `No genre took more than ${share} of your year.`,
  },
  collector: {
    name: 'Collector',
    why: () => 'A steady hand: a bit of everything, all year round.',
  },
};

export function DiggerType({ slide, year }: { slide: DiggerTypeSlide; year: number }) {
  const type = DIGGER_TYPES[slide.type];
  return (
    <SlideFrame tone="yellow" label="Your digger type" year={year} covers={slide.covers}>
      <Kicker>Your digger type</Kicker>
      <Headline at={200}>This year you were a</Headline>
      <Title at={600}>{type.name}</Title>
      <Line at={1000}>{type.why(formatShare(slide.share))}</Line>
      <Sticker tone="ink" className="wr-digger__sticker" at={1400}>
        {year}
      </Sticker>
    </SlideFrame>
  );
}
