import type { LabelsSlide } from '../../shared/wrapped';
import { formatMoney, plural } from '../format';
import { Headline, Kicker, RankList, SlideFrame } from '../ui';

export function Labels({ slide, year }: { slide: LabelsSlide; year: number }) {
  const [top] = slide.labels;
  if (!top) return null;
  return (
    <SlideFrame tone="kraft" label="Labels you supported" year={year} covers={slide.covers}>
      <Kicker>Labels you supported</Kicker>
      <Headline>
        You backed {top.name} {plural(top.buys, 'time', 'times')}
        {top.reached &&
          `, about ${formatMoney(top.reached)(top.reached.amount)} for the label and its artists`}
      </Headline>
      <RankList
        items={slide.labels.map((label) => ({
          key: label.name,
          name: label.name,
          detail: plural(label.buys, 'buy', 'buys'),
        }))}
      />
    </SlideFrame>
  );
}
