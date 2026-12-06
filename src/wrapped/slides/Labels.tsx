import type { LabelsSlide } from '../../shared/wrapped';
import { formatMoney, plural } from '../format';
import { delay, Headline, Kicker, Sleeve, SlideFrame } from '../ui';

export function Labels({ slide, year }: { slide: LabelsSlide; year: number }) {
  const [top] = slide.labels;
  if (!top) return null;
  return (
    <SlideFrame
      look="glow"
      tone="kraft"
      label="Labels you supported"
      year={year}
      covers={slide.covers}
    >
      <Kicker>Labels you supported</Kicker>
      <Headline>
        You backed {top.name} {plural(top.buys, 'time', 'times')}
        {top.reached && `, about ${formatMoney(top.reached)(top.reached.amount)} in all`}
      </Headline>
      {/* Each label by the cover of your latest buy from it: labels rarely have a picture of their own.
          A list, not a grid, so long names wrap instead of being cut off. */}
      <ol className="wr-labels">
        {slide.labels.map((label, n) => {
          const cover = label.covers[0];
          return (
            <li key={label.name} className="wr-labels__row wr-rise" style={delay(400 + n * 120)}>
              {cover ? (
                <Sleeve release={cover} size={2} />
              ) : (
                <span className="wr-sleeve wr-sleeve--field wr-sleeve--f3" />
              )}
              <b className="wr-labels__name">{label.name}</b>
              <small className="wr-labels__buys">{plural(label.buys, 'buy', 'buys')}</small>
            </li>
          );
        })}
      </ol>
    </SlideFrame>
  );
}
