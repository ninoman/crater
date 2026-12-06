import type { CSSProperties } from 'react';
import type { CrateMateSlide } from '../../shared/wrapped';
import { BigNumber, Crate, delay, Kicker, Line, SlideFrame, Title } from '../ui';

// Three sleeves lift out between the two crates: the shared records.
const LIFTED = [
  { x: -14, y: -26, r: -9 },
  { x: 13, y: -30, r: 7 },
  { x: 0, y: -38, r: -2 },
];

export function CrateMate({ slide, year }: { slide: CrateMateSlide; year: number }) {
  return (
    <SlideFrame tone="teal" label="Crate mate of the year" year={year}>
      <Kicker>Your crate mate of the year</Kicker>
      <Title at={150}>{slide.fan.name}</Title>
      <div className="wr-mates" aria-hidden="true">
        {LIFTED.map((lift, i) => (
          <span
            key={`${lift.x}`}
            className="wr-mates__shared"
            style={
              {
                ...delay(900 + i * 180),
                '--x': `${lift.x}cqw`,
                '--y': `${lift.y}cqw`,
                '--r': `${lift.r}deg`,
              } as CSSProperties
            }
          >
            <span className={`wr-sleeve wr-sleeve--field wr-sleeve--f${i + 1}`} />
          </span>
        ))}
        <Crate stamp="you" className="wr-mates__crate wr-mates__crate--you" />
        <Crate stamp={slide.fan.username} className="wr-mates__crate wr-mates__crate--them" />
      </div>
      <BigNumber size="lg" at={600} value={slide.shared} delayMs={1200} />
      <Line at={900}>releases in both your crates this year.</Line>
    </SlideFrame>
  );
}
