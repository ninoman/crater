import { Button } from './Button';

export interface WrappedCardProps {
  year: number;
  /** From 1 January the story is the year's final version. */
  final: boolean;
  onPlay: () => void;
  /** While the page is opening, Play waits. */
  opening?: boolean;
  /** The page didn't open; Play tries again. */
  failed?: boolean;
  /** The popup card's Not now. Without it there's no dismiss button. */
  onDismiss?: () => void;
}

/** The glossy invitation to play Crater Wrapped (decisions §44). */
export function WrappedCard({ year, final, onPlay, opening, failed, onDismiss }: WrappedCardProps) {
  return (
    <section className="dh-wrapped-card" aria-label={`Crater Wrapped ${year}`}>
      <div>
        <h2 className="dh-wrapped-card__title">Your {year} on Bandcamp</h2>
        <p className="dh-wrapped-card__description">
          {final ? 'The final cut of your year in buys.' : 'Your year in buys so far.'}
        </p>
      </div>
      <div className="dh-wrapped-card__actions">
        <Button variant="primary" onClick={onPlay} disabled={opening}>
          {opening ? 'Opening…' : 'Play'}
        </Button>
        {onDismiss && <Button onClick={onDismiss}>Not now</Button>}
      </div>
      {failed && (
        <p className="dh-wrapped-card__error" role="alert">
          Couldn’t open Wrapped. Try again, or reload the extension.
        </p>
      )}
    </section>
  );
}
