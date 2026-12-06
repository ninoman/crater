import type { FollowsSlide } from '../../shared/wrapped';
import { flag, formatCount, plural } from '../format';
import { BigNumber, Headline, Kicker, Line, RankList, SlideFrame } from '../ui';

export function Follows({ slide, year }: { slide: FollowsSlide; year: number }) {
  return (
    <SlideFrame tone="kraft" label="Where your follows are" year={year} covers={slide.covers}>
      <Kicker>Where your follows are</Kicker>
      <BigNumber size="lg" value={slide.newFollows} />
      <Headline at={400}>
        new follows. They make music in {plural(slide.countries, 'country', 'countries')}.
      </Headline>
      <RankList
        at={700}
        items={slide.topCountries.map((country) => ({
          key: country.code,
          name: (
            <>
              <span aria-hidden="true">{flag(country.code)}</span> {country.name}
            </>
          ),
          detail: formatCount(country.follows),
        }))}
      />
      {slide.topCities.length > 0 && (
        <Line at={1300}>Mostly from {slide.topCities.map((city) => city.name).join(', ')}.</Line>
      )}
    </SlideFrame>
  );
}
