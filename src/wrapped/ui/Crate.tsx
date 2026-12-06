import type { ReactNode } from 'react';
import { cx } from '../../ui';

/** The kraft crate the sleeves sit in, with a stamp on its front. */
export const Crate = ({ stamp, className }: { stamp: ReactNode; className?: string }) => (
  <div className={cx('wr-crate', className)} aria-hidden="true">
    <span className="wr-crate__stamp">{stamp}</span>
  </div>
);
