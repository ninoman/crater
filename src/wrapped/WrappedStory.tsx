import { useMemo } from 'react';
import { useStory } from '../hooks/useStory';
import { useWrappedAudio } from '../hooks/useWrappedAudio';
import type { ShownSlide, WrappedSummary } from '../shared/wrapped';
import { totalBuys } from './format';
import { Button, MutedIcon, SoundIcon } from '../ui';
import { storyTracks, yearCovers } from './shownSlides';
import { EndCard } from './slides/EndCard';
import { Outro } from './slides/Outro';
import { Slide } from './slides/Slide';
import { StoryPlayer } from './StoryPlayer';

const COLLAGE = 12;
// The digger ring and the first slide's crate take more of the year than the collage shows.
const MANY = 20;

/** The slides, the outro collage and the end card, played in the story frame. */
export function WrappedStory({
  summary,
  slides,
  reducedMotion,
}: {
  summary: WrappedSummary;
  slides: ShownSlide[];
  reducedMotion: boolean;
}) {
  const { state, dispatch } = useStory(slides.length + 2);
  // The hook reads one list for its lifetime; this view mounts only after Start, which also
  // unlocks autoplay.
  const tracks = useMemo(() => storyTracks(slides), [slides]);
  const { muted, toggleMute } = useWrappedAudio({
    tracks,
    index: state.index,
    playing: !state.paused,
  });
  const { year } = summary;
  const covers = yearCovers(slides, COLLAGE);
  const many = yearCovers(slides, MANY);
  const records = slides.find((s) => s.kind === 'year-in-records');
  const slide = slides[state.index];
  return (
    <main className="wr-page">
      <StoryPlayer
        label={`Crater Wrapped ${year}`}
        state={state}
        dispatch={dispatch}
        reducedMotion={reducedMotion}
        tools={
          <Button icon aria-label="Mute music" aria-pressed={muted} onClick={toggleMute}>
            {muted ? <MutedIcon /> : <SoundIcon />}
          </Button>
        }
      >
        {slide ? (
          <Slide slide={slide} year={year} yearCovers={many} />
        ) : state.index === slides.length ? (
          <Outro year={year} covers={covers} buys={records ? totalBuys(records.buys) : null} />
        ) : (
          <EndCard
            slides={slides}
            covers={covers}
            year={year}
            onReplay={() => dispatch({ type: 'replay' })}
          />
        )}
      </StoryPlayer>
    </main>
  );
}
