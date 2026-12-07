import type { Dispatch, ReactNode } from 'react';
import { useStoryGestures } from '../hooks/useStoryGestures';
import { Button, CloseIcon, PauseIcon, PlayIcon } from '../ui';
import { isLast, type StoryAction, type StoryState } from './story';
import { SlideMotionContext } from './ui';

/**
 * The story frame: progress bars, tap zones and the current slide, with pause, close and `tools`
 * in a rail beside it. Each bar's
 * fill is a CSS animation whose end moves on, so pausing CSS pauses the clock too. Under reduced
 * motion nothing advances on its own and slides show their final frame.
 */
export function StoryPlayer({
  label,
  state,
  dispatch,
  reducedMotion,
  tools,
  save,
  playing,
  children,
}: {
  label: string;
  state: StoryState;
  dispatch: Dispatch<StoryAction>;
  reducedMotion: boolean;
  /** More buttons in the rail, between close and pause, such as the music's mute. */
  tools?: ReactNode;
  /** The save control, last in the rail. */
  save?: ReactNode;
  /** What's sounding, shown small in the header. */
  playing?: ReactNode;
  children: ReactNode;
}) {
  const next = () => dispatch({ type: 'next' });
  const prev = () => dispatch({ type: 'prev' });
  const pause = (paused: boolean) => dispatch({ type: 'pause', paused });
  const gestures = useStoryGestures({
    paused: state.paused,
    onPause: pause,
    onNext: next,
    onPrev: prev,
  });
  const timed = !reducedMotion && !isLast(state);
  return (
    <section
      className="wr-story"
      aria-roledescription="story"
      aria-label={label}
      data-paused={state.paused || undefined}
    >
      <div className="wr-frame">
        <ol className="wr-bars" aria-hidden="true">
          {Array.from({ length: state.count }, (_, n) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: one bar per slide position
            <li key={n} className="wr-bars__bar">
              {n === state.index && timed ? (
                <span
                  key={state.run}
                  className="wr-bars__fill wr-bars__fill--running"
                  onAnimationEnd={next}
                />
              ) : (
                <span className="wr-bars__fill" data-full={n <= state.index || undefined} />
              )}
            </li>
          ))}
        </ol>
        {playing}
        <div className="wr-stage" {...gestures}>
          <SlideMotionContext.Provider value={{ paused: state.paused, still: reducedMotion }}>
            <div key={`${state.run}-${state.index}`} className="wr-stage__slide">
              {children}
            </div>
          </SlideMotionContext.Provider>
          <button
            type="button"
            className="wr-tap wr-tap--prev"
            aria-label="Previous slide"
            onClick={prev}
          />
          <button
            type="button"
            className="wr-tap wr-tap--next"
            aria-label="Next slide"
            onClick={next}
          />
        </div>
      </div>
      <div className="wr-tools">
        <Button icon aria-label="Close" onClick={() => window.close()}>
          <CloseIcon />
        </Button>
        {tools}
        <Button
          icon
          aria-label={state.paused ? 'Play' : 'Pause'}
          aria-pressed={state.paused}
          onClick={() => pause(!state.paused)}
        >
          {state.paused ? <PlayIcon /> : <PauseIcon />}
        </Button>
        {save}
      </div>
      <p className="dh-visually-hidden" aria-live="polite">
        Slide {state.index + 1} of {state.count}
      </p>
    </section>
  );
}
