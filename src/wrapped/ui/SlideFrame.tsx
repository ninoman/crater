import type { CSSProperties, ReactNode } from 'react';
import { useCoverTint } from '../../hooks/useCoverTint';
import type { WrappedRelease } from '../../shared/wrapped';
import { cx } from '../../ui';
import { CoverWall } from './CoverWall';
import { useSlideMotion } from './motion';

export type SlideTone = 'ink' | 'kraft' | 'teal' | 'paper' | 'yellow';

/**
 * One 9:16 slide. Content keeps to the middle; the top and bottom safe areas hold only the story
 * chrome and the brand mark, which every slide carries so its export is signed (D44). Its covers
 * drift behind the stat, and the first one tints the slide.
 */
export function SlideFrame({
  tone = 'ink',
  label,
  year,
  covers = [],
  backdrop,
  children,
}: {
  tone?: SlideTone;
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
      className={cx('wr-slide', `wr-slide--${tone}`, still && 'wr-still')}
      style={tint ? ({ '--wr-tint': tint } as CSSProperties) : undefined}
      aria-label={label}
    >
      {backdrop ?? <CoverWall covers={covers} />}
      <div className="wr-slide__body">{children}</div>
      <p className="wr-brand" aria-hidden="true">
        <span>Crater</span>
        <span>Wrapped {year}</span>
      </p>
    </article>
  );
}
