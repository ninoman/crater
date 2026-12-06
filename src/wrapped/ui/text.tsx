import type { ReactNode } from 'react';
import { delay } from './motion';

// The slide type scale: a small kicker, a condensed headline, a plain line and a title. The huge
// number is BigNumber.
// Each rises in after `at` ms.

interface TextProps {
  at?: number;
  children: ReactNode;
}

export const Kicker = ({ at = 0, children }: TextProps) => (
  <p className="wr-kicker wr-rise" style={delay(at)}>
    {children}
  </p>
);

export const Headline = ({ at = 120, children }: TextProps) => (
  <h2 className="wr-headline wr-rise" style={delay(at)}>
    {children}
  </h2>
);

export const Line = ({ at = 400, children }: TextProps) => (
  <p className="wr-line wr-rise" style={delay(at)}>
    {children}
  </p>
);

/** A release or a name set as the slide's subject. */
export const Title = ({ at = 600, children }: TextProps) => (
  <p className="wr-title wr-rise" style={delay(at)}>
    {children}
  </p>
);
