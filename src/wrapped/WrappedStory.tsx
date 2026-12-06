import { useStory } from '../hooks/useStory';
import type { ShownSlide, WrappedSummary } from '../shared/wrapped';
import { EndCard } from './slides/EndCard';
import { Slide } from './slides/Slide';
import { StoryPlayer } from './StoryPlayer';

/** The slides plus the end card, played in the story frame. */
export function WrappedStory({
  summary,
  slides,
  reducedMotion,
}: {
  summary: WrappedSummary;
  slides: ShownSlide[];
  reducedMotion: boolean;
}) {
  const { state, dispatch } = useStory(slides.length + 1);
  const slide = slides[state.index];
  return (
    <main className="wr-page">
      <StoryPlayer
        label={`Crater Wrapped ${summary.year}`}
        state={state}
        dispatch={dispatch}
        reducedMotion={reducedMotion}
      >
        {slide ? (
          <Slide slide={slide} year={summary.year} />
        ) : (
          <EndCard
            slides={slides}
            year={summary.year}
            onReplay={() => dispatch({ type: 'replay' })}
          />
        )}
      </StoryPlayer>
    </main>
  );
}
