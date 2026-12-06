import type { CSSProperties, ReactNode } from 'react';
import { useCoverTint } from '../../hooks/useCoverTint';
import type { WrappedRelease } from '../../shared/wrapped';
import { cx } from '../../ui';
import { CoverDrift } from './CoverDrift';
import { CoverWall } from './CoverWall';
import { useSlideMotion } from './motion';

export type SlideTone = 'ink' | 'kraft' | 'teal' | 'paper' | 'yellow';

/**
 * What sits behind the stat: the drifting cover wall, a few floating covers, a soft glow for
 * lists, or warm light drifting over a brighter tone (the opener).
 */
export type SlideLook = 'wall' | 'drift' | 'glow' | 'aurora';

/**
 * One 9:16 slide. Content keeps to the middle; the top and bottom safe areas hold only the story
 * chrome and the brand mark, which every slide carries so its export is signed (D44). Its covers
 * drift behind the stat, and the first one tints the slide.
 */
export function SlideFrame({
  tone = 'ink',
  look = 'wall',
  label,
  year,
  covers = [],
  backdrop,
  children,
}: {
  tone?: SlideTone;
  look?: SlideLook;
  /** What the slide is about, for screen readers. */
  label: string;
  year: number;
  covers?: WrappedRelease[];
  /** Full-bleed layer behind the content in place of the cover wall, e.g. blurred cover art. */
  backdrop?: ReactNode;
  children: ReactNode;
}) {
  const { still } = useSlideMotion();
  const tint = useCoverTint(covers[0]?.artId);
  return (
    <article
      className={cx(
        'wr-slide',
        `wr-slide--${tone}`,
        look === 'glow' && 'wr-slide--glow',
        look === 'aurora' && 'wr-slide--aurora',
        still && 'wr-still',
      )}
      style={tint ? ({ '--wr-tint': tint } as CSSProperties) : undefined}
      aria-label={label}
    >
      {backdrop ??
        (look === 'wall' ? (
          <CoverWall covers={covers} />
        ) : look === 'drift' ? (
          <CoverDrift covers={covers} />
        ) : look === 'aurora' ? (
          <div className="wr-aurora" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        ) : null)}
      <div className="wr-slide__body">{children}</div>
      <p className="wr-brand" aria-hidden="true">
        <span>Crater</span>
        <span>Wrapped {year}</span>
      </p>
    </article>
  );
}
