import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { WrappedWait } from '../shared/wrappedWait';
import { WaitScreen } from './WaitScreen';

const render = (wait: Parameters<typeof WaitScreen>[0]['wait']) =>
  renderToStaticMarkup(<WaitScreen year={2026} wait={wait} onRetry={() => {}} />);

type Syncing = Extract<WrappedWait, { state: 'syncing' }>;

const syncing = (overrides: Partial<Syncing> = {}): Syncing => ({
  state: 'syncing',
  steps: [
    { part: 'purchases', status: 'now' },
    { part: 'collection', status: 'next' },
  ],
  reading: { list: 'purchases', read: 460, expected: 1190 },
  etaMs: 120_000,
  retryInMs: null,
  slowed: false,
  ...overrides,
});

describe('WaitScreen', () => {
  // The title names the year from January (D73).
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 6) });
  });
  afterAll(() => {
    vi.useRealTimers();
  });

  it('keeps the same title and rows while loading and while waiting, so nothing jumps', () => {
    const loading = render(null);
    const waiting = render(syncing());
    for (const html of [loading, waiting]) {
      expect(html).toContain('Digging through your year…');
      expect(html).toContain('wr-wait__eta');
      expect(html).toContain('wr-wait__line');
    }
    expect(loading).toContain('wr-wait--quiet');
    expect(waiting).toContain('about 2 min');
    expect(waiting).toContain('460 of about 1,190 purchases read');
  });

  it('says a few minutes before there is an estimate, and when Bandcamp slows us down', () => {
    expect(render(syncing({ etaMs: null }))).toContain('a few minutes');
    const slowed = render(syncing({ slowed: true }));
    expect(slowed).toContain('Bandcamp asked us to slow down');
    // Slow is not failed: the estimate keeps its colour.
    expect(slowed).not.toContain('wr-wait__eta--');
  });

  it('keeps the count moving and counts down during a back-off', () => {
    const html = render(syncing({ slowed: true, retryInMs: 102_000 }));
    expect(html).toContain('460 of about 1,190 purchases read');
    expect(html).toContain('trying again in 1:42');
  });

  it('shows the collection read against its size, with the meter', () => {
    const html = render(
      syncing({
        steps: [
          { part: 'purchases', status: 'done' },
          { part: 'collection', status: 'now' },
        ],
        reading: { list: 'collection', read: 640, expected: 1176 },
      }),
    );
    expect(html).toContain('640 of about 1,176 records read');
    expect(html).not.toContain('wr-wait__hidden');
  });

  it('words a stopped sync by its cause, never guessing at sign-in', () => {
    const throttled = render({ state: 'failed', cause: 'throttled' });
    expect(throttled).toContain('Bandcamp needs a break');
    expect(render({ state: 'failed', cause: 'offline' })).toContain('Check your connection');
    expect(render({ state: 'failed', cause: 'other' })).toContain('The sync stopped');
    for (const cause of ['throttled', 'offline', 'other'] as const) {
      expect(render({ state: 'failed', cause })).not.toContain('signed in');
    }
  });
});
