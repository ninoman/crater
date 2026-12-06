import type { CSSProperties } from 'react';
import { fanImageUrl } from '../../bandcamp';
import type { CrowdSlide } from '../../shared/wrapped';
import { formatCount } from '../format';
import { BigNumber, Headline, Kicker, Line, SlideFrame } from '../ui';

const DOTS = 170;
const MATE_DOTS = 30;
const GOLDEN = 2.39996;

/** A sunflower spiral: dot i sits further out the later it appears, so the cloud grows. */
const dotAt = (i: number) => {
  const r = Math.sqrt((i + 0.5) / DOTS) * 47;
  return {
    left: `${50 + r * Math.cos(i * GOLDEN)}%`,
    top: `${50 + r * Math.sin(i * GOLDEN) * 0.92}%`,
    '--d': 500 + i * 14,
  } as CSSProperties;
};

/** The faces sit among the inner dots, spread round the middle. */
const faceSlot = (n: number) => 4 + n * 5;

export function Crowd({ slide, year }: { slide: CrowdSlide; year: number }) {
  const mates = Math.min(slide.crateMates, MATE_DOTS);
  const faces = new Map(slide.faces.map((fan, n) => [faceSlot(n), fan]));
  return (
    <SlideFrame look="glow" label="The crowd you dig with" year={year} covers={slide.covers}>
      <Kicker>The crowd you dig with</Kicker>
      <BigNumber value={slide.fans} />
      <Headline at={400}>fans read into your Crater</Headline>
      <div className="wr-cloud" aria-hidden="true">
        {Array.from({ length: DOTS }, (_, i) => {
          const fan = faces.get(i);
          if (fan?.imageId)
            return (
              <img
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed decoration
                key={i}
                className="wr-cloud__face"
                style={dotAt(i)}
                src={fanImageUrl(fan.imageId, 42)}
                alt=""
              />
            );
          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed decoration
              key={i}
              className={
                i % Math.ceil(DOTS / Math.max(mates, 1)) === 0 && mates > 0
                  ? 'wr-cloud__dot wr-cloud__dot--mate'
                  : 'wr-cloud__dot'
              }
              style={dotAt(i)}
            />
          );
        })}
      </div>
      <Line at={700}>
        {formatCount(slide.collections)} collections flipped through, and{' '}
        {formatCount(slide.crateMates)} crate mates found among them.
      </Line>
    </SlideFrame>
  );
}
