import type { CSSProperties } from 'react';
import { cx } from '../../ui';
import { formatCount } from '../format';
import { CountUp, delay } from './motion';

/**
 * The slide's huge number, counting up. Long numbers shrink to fit the width: the CSS divides by
 * the final text's length.
 */
export function BigNumber({
  value,
  format = formatCount,
  size = 'xl',
  at = 200,
  delayMs,
}: {
  value: number;
  format?: (n: number) => string;
  size?: 'xl' | 'lg';
  at?: number;
  delayMs?: number;
}) {
  const style = { ...delay(at), '--chars': format(value).length } as CSSProperties;
  return (
    <p className={cx('wr-big', `wr-big--${size}`, 'wr-rise')} style={style}>
      <CountUp value={value} format={format} delayMs={delayMs} />
    </p>
  );
}
