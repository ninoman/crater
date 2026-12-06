// Assembles the whole Wrapped summary from the slide scorers, picking tracks in story order.

import type {
  DiggerTypeSlide,
  HiddenSlide,
  ShownSlide,
  WrappedSlide,
  WrappedSummary,
  WrappedTrack,
  YourYearSlide,
} from '../../shared/wrapped';
import { labels, topArtists } from './backers';
import { coversOf } from './covers';
import { crateMate, crowd } from './crateMate';
import { type WrappedContext, wrappedContext } from './context';
import { deepestCut } from './deepestCut';
import { diggerType } from './diggerType';
import { earlySupporter } from './earlySupporter';
import { follows } from './follows';
import { foundThroughCrater } from './foundThroughCrater';
import { fridays } from './fridays';
import { backed } from './money';
import { trackPicker } from './tracks';
import type { Scored, WrappedInput } from './types';
import { wishlist } from './wishlist';
import { yearInRecords } from './yearInRecords';
import { yourSound } from './yourSound';
import { yourYear } from './yourYear';

/** Fewer buys this year than this and there's no recap. */
export const MIN_BUYS = 10;

type Pick = ReturnType<typeof trackPicker>;

function finish<S extends ShownSlide>(
  scored: Scored<S>,
  pick: Pick,
  credits: WrappedContext['credits'],
): S | HiddenSlide {
  if (scored.hidden === true) return scored;
  const { candidates, covers, ...slide } = scored;
  // The draft is the slide minus its track and covers: adding them back makes the slide.
  return {
    ...slide,
    hidden: false,
    track: pick(candidates),
    covers: coversOf(credits, covers ?? candidates),
  } as unknown as S;
}

function yourYearSlide(context: WrappedContext, pick: Pick): YourYearSlide | HiddenSlide {
  const draft = yourYear(context);
  if (draft.hidden === true) return draft;
  const { candidates, seasons, ...slide } = draft;
  const track = pick(candidates);
  return {
    ...slide,
    hidden: false,
    track,
    covers: coversOf(context.credits, candidates),
    seasons: seasons.map(({ candidates: seasonCandidates, ...season }) => ({
      ...season,
      track: pick(seasonCandidates),
      covers: coversOf(context.credits, seasonCandidates),
    })),
  };
}

export function summarizeWrapped(input: WrappedInput): WrappedSummary {
  const context = wrappedContext(input);
  const pick = trackPicker(context.credits);
  const slides: WrappedSlide[] = [
    finish(yearInRecords(context), pick, context.credits),
    finish(backed(context), pick, context.credits),
    finish(deepestCut(context), pick, context.credits),
    finish(earlySupporter(context), pick, context.credits),
    finish(labels(context), pick, context.credits),
    finish(topArtists(context), pick, context.credits),
    finish(fridays(context), pick, context.credits),
    finish(yourSound(context), pick, context.credits),
    finish(crateMate(context), pick, context.credits),
    finish(foundThroughCrater(context), pick, context.credits),
    yourYearSlide(context, pick),
    finish(crowd(context), pick, context.credits),
    finish(follows(context), pick, context.credits),
    finish(wishlist(context), pick, context.credits),
  ];

  const digger = diggerType(context);
  const reprised = slides.find((slide) => slide.kind === digger?.reprise);
  const repriseTrack: WrappedTrack = reprised && !reprised.hidden ? reprised.track : [];
  const closer: DiggerTypeSlide | HiddenSlide = digger
    ? {
        kind: 'digger-type',
        hidden: false,
        type: digger.type,
        share: digger.share,
        track: repriseTrack,
        covers: reprised && !reprised.hidden ? reprised.covers : [],
      }
    : { kind: 'digger-type', hidden: true, reason: 'no-data' };
  slides.push(closer);

  return {
    year: input.year,
    computedAt: input.now,
    final: input.now >= new Date(input.year + 1, 0, 1).getTime(),
    eligible: context.buys.length >= MIN_BUYS,
    slides,
  };
}
