import { useOpenWrapped } from '../hooks/useOpenWrapped';
import type { WrappedEntryView } from '../hooks/useWrappedEntry';
import { popupEntry } from '../shared/wrappedEntry';
import { updateWrappedPromo } from '../shared/wrappedStore';
import { Button, WrappedCard } from '../ui';

type On = Extract<WrappedEntryView, { state: 'on' }>;

function dismissCard(): void {
  void updateWrappedPromo((promo) => ({ ...promo, cardDismissed: true }));
}

/** The popup's glossy card, until the story is first opened or the card is dismissed (decisions §44). */
export function WrappedPromoCard({ entry }: { entry: On }) {
  const { status, open } = useOpenWrapped();
  if (!popupEntry(entry.promo).promoted) return null;
  return (
    <div className="dh-popup__wrapped">
      <WrappedCard
        year={entry.season.year}
        final={entry.season.final}
        onPlay={open}
        opening={status === 'opening'}
        failed={status === 'error'}
        onDismiss={dismissCard}
      />
    </div>
  );
}

/** The quiet way back once the promotion is over: a plain row, in season only. */
export function WrappedReplayRow({ entry }: { entry: On }) {
  const { status, open } = useOpenWrapped();
  if (popupEntry(entry.promo).promoted) return null;
  return (
    <div className="dh-popup__wrapped-row">
      <span>Wrapped {entry.season.year}</span>
      <Button variant="link" onClick={open} disabled={status === 'opening'}>
        {status === 'error' ? 'Couldn’t open, try again' : 'Replay'}
      </Button>
    </div>
  );
}
