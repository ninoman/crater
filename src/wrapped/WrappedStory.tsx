import { useStory } from '../hooks/useStory';
import type { ShownSlide, WrappedSummary } from '../shared/wrapped';
import { totalBuys } from './format';
import { yearCovers } from './shownSlides';
import { EndCard } from './slides/EndCard';
import { Intro } from './slides/Intro';
import { Outro } from './slides/Outro';
import { Slide } from './slides/Slide';
import { StoryPlayer } from './StoryPlayer';

const COLLAGE = 12;

/** The intro, the slides, the outro collage and the end card, played in the story frame. */
export function WrappedStory({
  summary,
  slides,
  reducedMotion,
}: {
  summary: WrappedSummary;
  slides: ShownSlide[];
  reducedMotion: boolean;
}) {
  const { state, dispatch } = useStory(slides.length + 3);
  const { year } = summary;
  const covers = yearCovers(slides, COLLAGE);
  const records = slides.find((s) => s.kind === 'year-in-records');
  const slide = slides[state.index - 1];
  return (
    <main className="wr-page">
      <StoryPlayer
        label={`Crater Wrapped ${year}`}
        state={state}
        dispatch={dispatch}
        reducedMotion={reducedMotion}
      >
        {state.index === 0 ? (
          <Intro year={year} covers={covers} />
        ) : slide ? (
          <Slide slide={slide} year={year} />
        ) : state.index === slides.length + 1 ? (
          <Outro year={year} covers={covers} buys={records ? totalBuys(records.buys) : null} />
        ) : (
          <EndCard slides={slides} year={year} onReplay={() => dispatch({ type: 'replay' })} />
        )}
      </StoryPlayer>
    </main>
  );
}
