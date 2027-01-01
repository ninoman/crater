import { yearWords } from '../yearWords';
import type { FollowsSlide } from '../../shared/wrapped';
import { flag, plural } from '../format';
import { BigNumber, Headline, Kicker, Line, RankList, SlideFrame } from '../ui';

export function Follows({ slide, year }: { slide: FollowsSlide; year: number }) {
  return (
    <SlideFrame look="glow" tone="kraft" label="Your new follows" year={year} covers={slide.covers}>
      <Kicker>Your new follows</Kicker>
      <BigNumber size="lg" value={slide.newFollows} />
      <Headline at={400}>fans, artists and labels followed {yearWords(year).inYear}</Headline>
      {slide.topCountries.length > 0 && (
        <Line at={600}>
          The new artists and labels make music in {plural(slide.countries, 'country', 'countries')}
          . Most of them in:
        </Line>
      )}
      <RankList
        at={700}
        items={slide.topCountries.map((country) => ({
          key: country.code,
          name: (
            <>
              <span aria-hidden="true">{flag(country.code)}</span> {country.name}
            </>
          ),
          detail: plural(country.follows, 'follow', 'follows'),
        }))}
      />
      {slide.topCities.length > 0 && (
        <Line at={1300}>Mostly from {slide.topCities.map((city) => city.name).join(', ')}.</Line>
      )}
    </SlideFrame>
  );
}
