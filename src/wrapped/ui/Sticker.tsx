import type { ReactNode } from 'react';
import { cx } from '../../ui';
import { delay, TEMPO } from './motion';

/** Stickers land this much sooner than their slide's `at` says (round 10), in real ms. */
const LEAD_MS = 800;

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
  <p
    className={cx('wr-sticker', `wr-sticker--${tone}`, className)}
    style={delay(Math.max(0, at - LEAD_MS / TEMPO))}
  >
    {children}
  </p>
);
