import type { ReactNode } from 'react';
import { cx } from '../../ui';
import { useSlideMotion } from './motion';

export type SlideTone = 'ink' | 'kraft' | 'teal' | 'paper' | 'yellow';

/**
 * One 9:16 slide. Content keeps to the middle; the top and bottom safe areas hold only the story
 * chrome and the brand mark, which every slide carries so its export is signed (D44).
 */
export function SlideFrame({
  tone = 'ink',
  label,
  year,
  backdrop,
  children,
}: {
  tone?: SlideTone;
  /** What the slide is about, for screen readers. */
  label: string;
  year: number;
  /** Full-bleed layer behind the content, e.g. blurred cover art. */
  backdrop?: ReactNode;
  children: ReactNode;
}) {
  const { still } = useSlideMotion();
  return (
    <article
      className={cx('wr-slide', `wr-slide--${tone}`, still && 'wr-still')}
      aria-label={label}
    >
      {backdrop}
      <div className="wr-slide__body">{children}</div>
      <p className="wr-brand" aria-hidden="true">
        <span>Crater</span>
        <span>Wrapped {year}</span>
      </p>
    </article>
  );
}
