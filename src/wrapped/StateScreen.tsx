import type { ReactNode } from 'react';
import { cx } from '../ui';
import { FramePage } from './FramePage';
import { Crate } from './ui';

/**
 * The page before the story: loading, not enough data and error, in the story's own look. A small
 * crate sits above the words; while loading its sleeves flip, as if Crater were digging.
 */
export function StateScreen({
  year,
  title,
  line,
  busy = false,
  tone = 'neutral',
  action,
  children,
}: {
  year: number;
  title: ReactNode;
  line?: ReactNode;
  busy?: boolean;
  tone?: 'neutral' | 'error';
  action?: ReactNode;
  /** Between the title and the line, e.g. the wait's steps and estimate. */
  children?: ReactNode;
}) {
  return (
    <FramePage>
      <div
        className={cx('wr-state', busy && 'wr-state--busy', tone === 'error' && 'wr-state--error')}
        role={tone === 'error' ? 'alert' : 'status'}
        aria-busy={busy}
      >
        <div className="wr-state__crate" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`wr-state__sleeve wr-sleeve--field wr-sleeve--f${i + 1}`} />
          ))}
          <Crate className="wr-state__box" />
        </div>
        <p className="wr-kicker">Crater Wrapped {year}</p>
        <h1 className="wr-state__title">{title}</h1>
        {children}
        {line && <p className="wr-state__line">{line}</p>}
        {action}
      </div>
    </FramePage>
  );
}
