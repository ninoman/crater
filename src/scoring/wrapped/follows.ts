// Slide 13: your new follows this year, and the top cities and countries of the artists and
// labels among them. Only band accounts carry a location.

import type { FollowsSlide, PlaceCount } from '../../shared/wrapped';
import type { WrappedContext } from './context';
import { yearOf } from './dates';
import { countryName, parseLocation } from './places';
import { hidden, type Scored } from './types';

const TOP = 3;

function top(counts: Map<string, number>): PlaceCount[] {
  return [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .slice(0, TOP)
    .map(([name, follows]) => ({ name, follows }));
}

export function follows({ input }: WrappedContext): Scored<FollowsSlide> {
  // Places count only this year's new follows, so they add up to at most `newFollows`.
  const fresh = input.follows.filter((follow) => yearOf(follow.followedAt) === input.year);
  const newFollows = fresh.length;
  const cities = new Map<string, number>();
  const countries = new Map<string, number>();
  const cityBands = new Map<string, number[]>();
  let somewhere = 0;
  for (const follow of fresh) {
    if (follow.kind !== 'band' || !follow.location) continue;
    const place = parseLocation(follow.location);
    if (!place?.country) {
      somewhere += 1;
      continue;
    }
    countries.set(place.country, (countries.get(place.country) ?? 0) + 1);
    if (place.city) {
      cities.set(place.city, (cities.get(place.city) ?? 0) + 1);
      cityBands.set(place.city, [...(cityBands.get(place.city) ?? []), follow.id]);
    }
  }
  if (countries.size === 0 && newFollows === 0) return hidden('follows', 'no-data');

  const topCities = top(cities);
  // The newest release from a follow in your top city ties the place to a sound.
  const bands = new Set(cityBands.get(topCities[0]?.name ?? '') ?? []);
  const candidates = input.followReleases
    .filter((release) => bands.has(release.bandId))
    .sort((a, b) => b.releasedAt - a.releasedAt);

  return {
    kind: 'follows',
    newFollows,
    topCities,
    topCountries: top(countries).map(({ name: code, follows }) => ({
      name: countryName(code),
      code,
      follows,
    })),
    countries: countries.size,
    somewhere,
    candidates,
  };
}
