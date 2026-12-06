import type { WrappedRelease } from '../../shared/wrapped';
import { Crate, delay, Kicker, Sleeve, SlideFrame, Title } from '../ui';

/** The opener after Start: the crate's lid swings open and the year's first covers rise out. */
export function Intro({ year, covers }: { year: number; covers: WrappedRelease[] }) {
  return (
    <SlideFrame
      label={`Crater Wrapped ${year}`}
      year={year}
      covers={covers.slice(0, 1)}
      backdrop={null}
    >
      <div className="wr-intro" aria-hidden="true">
        {covers.slice(0, 3).map((release, i) => (
          <span
            key={release.itemKey}
            className="wr-intro__sleeve"
            style={delay(1300 + i * 220, i - 1)}
          >
            <Sleeve release={release} size={2} />
          </span>
        ))}
        <Crate stamp={year} className="wr-intro__crate" />
        <span className="wr-intro__lid" />
      </div>
      <Kicker at={2000}>Crater Wrapped</Kicker>
      <Title at={2200}>Your {year} in records</Title>
    </SlideFrame>
  );
}
