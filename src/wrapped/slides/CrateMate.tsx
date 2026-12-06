import type { CSSProperties } from 'react';
import { fanImageUrl } from '../../bandcamp';
import type { CrateMateSlide } from '../../shared/wrapped';
import { BigNumber, Crate, delay, Kicker, Line, Sleeve, SlideFrame } from '../ui';

const MAX_SLEEVES = 5;

/** Where each shared sleeve lands in the fan above the crates, from the middle out. */
const fanned = (i: number, n: number) => {
  const offset = i - (n - 1) / 2;
  return {
    '--x': `${offset * 12}cqw`,
    '--y': `${Math.abs(offset) * 3}cqw`,
    '--r': `${offset * 7}deg`,
  };
};

export function CrateMate({ slide, year }: { slide: CrateMateSlide; year: number }) {
  const { fan } = slide;
  // shortcut: the slide's track is its shared buys, rarest first; a `sharedReleases` field on the
  // summary would stop this leaning on what plays. Upgrade when the Stats contract adds it.
  const shared = slide.track.slice(0, MAX_SLEEVES);
  return (
    <SlideFrame tone="teal" label="Crate mate of the year" year={year}>
      <Kicker>Your crate mate of the year</Kicker>
      <div className="wr-mate wr-rise" style={delay(150)}>
        {fan.imageId ? (
          <img className="wr-mate__avatar" src={fanImageUrl(fan.imageId, 2)} alt="" />
        ) : (
          <span className="wr-mate__avatar wr-mate__avatar--empty" aria-hidden="true">
            {fan.name.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="wr-mate__names">
          <span className="wr-mate__name">{fan.name}</span>
          <span className="wr-mate__username">bandcamp.com/{fan.username}</span>
        </span>
      </div>
      <div className="wr-mates" aria-hidden="true">
        {shared.map((release, i) => (
          <span
            key={release.itemKey}
            className="wr-mates__shared"
            style={{ ...delay(900 + i * 160), ...fanned(i, shared.length) } as CSSProperties}
          >
            <Sleeve release={release} />
          </span>
        ))}
        <Crate stamp="You" className="wr-mates__crate wr-mates__crate--you" />
        <Crate stamp={fan.name} className="wr-mates__crate wr-mates__crate--them" />
      </div>
      <BigNumber size="lg" at={600} value={slide.shared} delayMs={1200} />
      <Line at={900}>releases in both your crates this year.</Line>
    </SlideFrame>
  );
}
