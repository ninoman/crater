import type { ReactNode } from 'react';
import { cx } from '../../ui';

/**
 * A wooden record crate, seen from the front and a little above: its back wall shows over the
 * front panel. The crate makes no stacking context, so what a slide places between the back (z 1)
 * and the front (z 20) sits inside it. Don't animate the crate itself, only its parts.
 */
export const Crate = ({ stamp, className }: { stamp?: ReactNode; className?: string }) => (
  <div className={cx('wr-crate', className)} aria-hidden="true">
    <span className="wr-crate__back" />
    <span className="wr-crate__front">
      {stamp && <span className="wr-crate__stamp">{stamp}</span>}
    </span>
  </div>
);
