import { useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useWrappedSummary } from '../hooks/useWrappedSummary';
import { Button, EmptyState, WorkingState } from '../ui';
import { WrappedStory } from './WrappedStory';
import { shownSlides } from './shownSlides';
import { totalBuys } from './format';

/** The Wrapped page: loading, error and not-enough states, then Start, then the story. */
export function WrappedApp() {
  const view = useWrappedSummary();
  const reducedMotion = useReducedMotion();
  const [started, setStarted] = useState(false);

  if (view.status === 'loading')
    return (
      <StateScreen>
        <WorkingState title="Wrapping your year…" />
      </StateScreen>
    );
  if (view.status === 'error')
    return (
      <StateScreen>
        <EmptyState tone="error" title="Wrapped couldn't load" description={view.message} />
      </StateScreen>
    );

  const { summary } = view;
  const slides = shownSlides(summary);
  if (!summary.eligible || slides.length === 0) {
    const records = slides.find((s) => s.kind === 'year-in-records');
    return (
      <StateScreen>
        <EmptyState
          title={`Not enough in ${summary.year} for a story yet`}
          description={
            records
              ? `${totalBuys(records.buys)} buys so far. Wrapped needs at least 10 to tell a story.`
              : 'Wrapped needs at least 10 buys this year to tell a story.'
          }
        />
      </StateScreen>
    );
  }

  if (!started)
    return (
      <main className="wr-start">
        <p className="wr-kicker">Crater Wrapped</p>
        <h1 className="wr-start__title">Your {summary.year} in records</h1>
        <p className="wr-start__line">
          {slides.length} slides about what you dug up this year. Arrow keys or taps move, Space
          pauses.
        </p>
        {/* Step 2: this click also unlocks audio and asks for the cover-art permission (D44). */}
        <Button
          variant="primary"
          className="wr-start__go"
          onClick={() => setStarted(true)}
          autoFocus
        >
          Start
        </Button>
      </main>
    );

  return <WrappedStory summary={summary} slides={slides} reducedMotion={reducedMotion} />;
}

const StateScreen = ({ children }: { children: React.ReactNode }) => (
  <main className="wr-state">
    <div className="wr-state__panel">{children}</div>
  </main>
);
