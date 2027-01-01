import { yearWords } from './yearWords';
import { useState } from 'react';
import { useArtPermission } from '../hooks/useArtPermission';
import { useElapsed } from '../hooks/useElapsed';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useWrapped } from '../hooks/useWrapped';
import { useWrappedWait } from '../hooks/useWrappedWait';
import { sendMessage } from '../shared/messages';
import { wrappedYear } from '../shared/wrappedEntry';
import { Button } from '../ui';
import { formatCount, plural } from './format';
import { FramePage } from './FramePage';
import { shownSlides } from './shownSlides';
import { StateScreen } from './StateScreen';
import { WaitScreen } from './WaitScreen';
import { WrappedStory } from './WrappedStory';

/** The loading crate's sleeves stand up from face down (story.css), then Start fades in. */
const DIG_PASS_MS = 1000;

/** The Wrapped page for its year: loading, not enough data and error, then Start, then the story. */
export function WrappedApp() {
  const year = wrappedYear(new Date());
  const words = yearWords(year);
  const { view, reload } = useWrapped(year);
  const reducedMotion = useReducedMotion();
  const [started, setStarted] = useState(false);
  const art = useArtPermission();
  // Data that arrives early waits for the dig to finish its pass; later data shows at once.
  const dug = useElapsed(reducedMotion ? 0 : DIG_PASS_MS);
  // Before your first full sync has finished, the page waits for it and then loads the story (§52).
  const waiting = view.state === 'not-enough-data' && view.reason === 'not-synced';
  const wait = useWrappedWait(waiting, reload);

  const notEnough = `Not enough in ${year} for a story${words.over ? '' : ' yet'}`;
  const retry = () => void sendMessage('resync', {});
  // Loading and waiting are one screen, so the crate never restarts and nothing jumps (§52).
  if (view.state === 'loading' || !dug || (waiting && wait?.state !== 'signed-out'))
    return (
      <WaitScreen
        year={year}
        wait={waiting && wait?.state !== 'ready' && wait?.state !== 'signed-out' ? wait : null}
        onRetry={retry}
      />
    );
  if (view.state === 'error')
    return (
      <StateScreen
        year={year}
        tone="error"
        title="Wrapped couldn't load"
        line={view.error}
        action={
          <Button variant="primary" onClick={reload}>
            Try again
          </Button>
        }
      />
    );
  if (view.state === 'not-enough-data')
    return waiting ? (
      <StateScreen
        year={year}
        title="Crater hasn't read your collection yet"
        line={`Open your Bandcamp profile while signed in. Crater syncs your collection there, then your ${words.name} is ready here.`}
      />
    ) : (
      <StateScreen
        year={year}
        title={notEnough}
        line={`${plural(view.buys, 'buy', 'buys')} ${words.over ? words.inYear : 'so far'}. Wrapped needs ${formatCount(view.needed)} to tell a story.`}
      />
    );

  const { summary } = view;
  const slides = shownSlides(summary);
  if (slides.length === 0) return <StateScreen year={year} title={notEnough} />;

  if (!started)
    return (
      <FramePage>
        <div className="wr-start">
          <p className="wr-kicker">Crater Wrapped</p>
          <h1 className="wr-start__title">Your {summary.year} in records</h1>
          <p className="wr-start__line">
            {slides.length} slides about what you dug up {words.inYear}. Arrow keys or taps move,
            Space pauses.
          </p>
          {/* This click also unlocks audio and asks for the cover-art permission (D44). */}
          <Button
            variant="primary"
            className="wr-start__go"
            onClick={() => {
              void art.askOnce();
              setStarted(true);
            }}
            autoFocus
          >
            Start
          </Button>
        </div>
      </FramePage>
    );

  return <WrappedStory summary={summary} slides={slides} reducedMotion={reducedMotion} />;
}
