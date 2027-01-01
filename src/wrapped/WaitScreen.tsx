import { yearWords } from './yearWords';
import type { SyncFailure } from '../shared/sync';
import type { Reading, WaitPart, WrappedWait } from '../shared/wrappedWait';
import { Button, cx } from '../ui';
import { formatCount, formatCountdown, formatWait } from './format';
import { StateScreen } from './StateScreen';

/** What went wrong says what to do; sign-in is never guessed at. */
const FAILED: Record<SyncFailure, { title: string; line: string }> = {
  throttled: {
    title: 'Bandcamp needs a break',
    line: 'It kept asking us to slow down. Try again in a few minutes; what was read so far is kept.',
  },
  offline: {
    title: "Can't reach Bandcamp",
    line: 'Check your connection, then try again.',
  },
  other: {
    title: 'The sync stopped',
    line: 'Something went wrong while reading Bandcamp. Try again; what was read so far is kept.',
  },
};

type Syncing = Extract<WrappedWait, { state: 'syncing' }>;

const PART_NAMES: Record<WaitPart, string> = { collection: 'Collection', purchases: 'Purchases' };

const LIST_NOUNS: Record<Reading['list'], string> = {
  purchases: 'purchases',
  collection: 'records',
  wishlist: 'wishlist items',
  following: 'follows',
};

/** How far the current list is, then why it's slow, if it is. */
function waitLine(wait: Syncing): string {
  const { reading } = wait;
  if (!reading) return 'Putting your story together.';
  const of = reading.expected ? ` of about ${formatCount(reading.expected)}` : '';
  const count = `${formatCount(reading.read)}${of} ${LIST_NOUNS[reading.list]} read.`;
  if (wait.retryInMs !== null)
    return `${count} Bandcamp asked for a break: trying again in ${formatCountdown(wait.retryInMs)}.`;
  if (wait.slowed) return `${count} Bandcamp asked us to slow down, so it's slower.`;
  return `${count} ${reading.list === 'purchases' ? 'The story starts here by itself.' : 'Keep this tab open, or come back later.'}`;
}

/**
 * "Crate dig" (decisions §52): the one screen before Start, for loading and for waiting on your
 * first sync alike, so nothing jumps between them. The steps, time left and line below the title
 * keep their space from the first frame; `wait` is null while there's nothing to wait for (yet).
 */
export function WaitScreen({
  year,
  wait,
  onRetry,
}: {
  year: number;
  wait: Exclude<WrappedWait, { state: 'ready' } | { state: 'signed-out' }> | null;
  onRetry: () => void;
}) {
  if (wait?.state === 'failed')
    return (
      <StateScreen
        year={year}
        tone="error"
        {...FAILED[wait.cause]}
        action={
          <Button variant="primary" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    );

  const syncing = wait?.state === 'syncing' ? wait : null;
  const reading = syncing?.reading ?? null;
  const expected = reading?.expected ?? null;

  return (
    <StateScreen year={year} busy title={`Digging through your ${yearWords(year).name}…`}>
      <div className={cx('wr-wait', !syncing && 'wr-wait--quiet')}>
        <ol className="wr-wait__steps">
          {(syncing?.steps ?? []).map(({ part, status }) => (
            <li key={part} className={`wr-wait__step--${status}`}>
              {PART_NAMES[part]}
            </li>
          ))}
          <li className="wr-wait__step--next">Story</li>
        </ol>
        <p className="wr-wait__eta">
          {syncing ? (syncing.etaMs === null ? 'a few minutes' : formatWait(syncing.etaMs)) : ''}
        </p>
        <progress
          className={cx('wr-wait__meter', !expected && 'wr-wait__hidden')}
          max={expected ?? 1}
          // Never quite full: the count is only about as many as you own.
          value={expected ? Math.min(reading?.read ?? 0, expected * 0.97) : 0}
          aria-label="Read so far"
        />
        <p className="wr-wait__line" aria-live="polite">
          {syncing ? waitLine(syncing) : ''}
        </p>
      </div>
    </StateScreen>
  );
}
