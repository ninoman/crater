import type { EarlySupporterSlide } from '../../shared/wrapped';
import { formatCount } from '../format';
import { BigNumber, delay, Headline, Kicker, Sleeve, SlideFrame } from '../ui';

export function EarlySupporter({ slide, year }: { slide: EarlySupporterSlide; year: number }) {
  return (
    <SlideFrame look="glow" tone="paper" label="Early supporter" year={year} covers={slide.covers}>
      <Kicker>Early supporter</Kicker>
      <BigNumber size="lg" value={slide.count} />
      <Headline at={400}>times you got there before the crowd</Headline>
      <ol className="wr-picks">
        {slide.picks.map((pick, n) => (
          <li
            key={pick.release.itemKey}
            className="wr-picks__row wr-rise"
            style={delay(800 + n * 180)}
          >
            <Sleeve release={pick.release} className="wr-picks__cover" />
            <span className="wr-picks__text">
              <b>{pick.release.title}</b>
              <small>
                buyer #{pick.position} · {formatCount(pick.ownersNow)} owners now
              </small>
            </span>
          </li>
        ))}
      </ol>
    </SlideFrame>
  );
}
