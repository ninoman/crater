// Slides 9 and 12: your crate mate of the year (the most releases you both bought this year), and
// the crowd you dig with (lifetime counts of your Crater database).

import { keyToNumber } from '../../bandcamp';
import type { CrateMateSlide, CrowdSlide } from '../../shared/wrapped';
import { MAX_COVERS } from '../../shared/wrapped';
import { byRarity, type WrappedContext } from './context';
import { coversOf } from './covers';
import { yearOf } from './dates';
import { hidden, type Scored, type WrappedCrateMate, type WrappedItem } from './types';

/** Crate mates' faces on the crowd slide. */
const FACES = 8;

/** Shared covers drifting behind the crate. */
const BACKDROP = 3;

/** Fewer shared buys than this says nothing about the year. */
const MIN_SHARED = 2;

/** Which of your buys this crate mate also bought this year. */
function sharedThisYear(
  mate: WrappedCrateMate,
  buys: readonly WrappedItem[],
  year: number,
): WrappedItem[] {
  const theirs = new Set<number>();
  mate.matchIds.forEach((id, i) => {
    const at = mate.matchTimes[i] ?? 0;
    if (at > 0 && yearOf(at) === year) theirs.add(id);
  });
  return buys.filter((item) => theirs.has(keyToNumber(item.matchKey)));
}

export function crateMate({ input, buys, credits }: WrappedContext): Scored<CrateMateSlide> {
  const best = input.crateMates
    .map((mate) => ({ mate, shared: sharedThisYear(mate, buys, input.year) }))
    .sort(
      (a, b) => b.shared.length - a.shared.length || (b.mate.lately ?? -1) - (a.mate.lately ?? -1),
    )[0];
  if (!best) return hidden('crate-mate', 'no-data');
  if (best.shared.length < MIN_SHARED) return hidden('crate-mate', 'too-few');
  const candidates = [...best.shared].sort(byRarity);
  return {
    kind: 'crate-mate',
    fan: best.mate.fan,
    shared: best.shared.length,
    moreShared: coversOf(credits, candidates, MAX_COVERS + BACKDROP).slice(MAX_COVERS),
    candidates,
  };
}

export function crowd({ input, buys }: WrappedContext): Scored<CrowdSlide> {
  if (input.crowd.fans === 0) return hidden('crowd', 'no-data');
  // The crowd's common ground: the buy most of your crate mates own.
  const owners = new Map<number, number>();
  for (const mate of input.crateMates) {
    for (const id of mate.matchIds) owners.set(id, (owners.get(id) ?? 0) + 1);
  }
  const common = buys
    .filter((item) => owners.has(keyToNumber(item.matchKey)))
    .sort(
      (a, b) =>
        (owners.get(keyToNumber(b.matchKey)) ?? 0) - (owners.get(keyToNumber(a.matchKey)) ?? 0),
    );
  return {
    kind: 'crowd',
    fans: input.crowd.fans,
    collections: input.crowd.collections,
    crateMates: input.crateMates.length,
    faces: [...input.crateMates]
      .sort((a, b) => (b.lately ?? -1) - (a.lately ?? -1))
      .slice(0, FACES)
      .map((mate) => mate.fan),
    candidates: common,
  };
}
