import type { ReactNode } from 'react';
import { cx } from '../../ui';
import { delay } from './motion';

/** A round price sticker slapped on at an angle, landing after `at` ms. */
export const Sticker = ({
  at = 1200,
  tone = 'yellow',
  className,
  children,
}: {
  at?: number;
  tone?: 'yellow' | 'orange' | 'ink';
  className?: string;
  children: ReactNode;
}) => (
  <p className={cx('wr-sticker', `wr-sticker--${tone}`, className)} style={delay(at)}>
    {children}
  </p>
);
