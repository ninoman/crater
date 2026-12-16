// @vitest-environment jsdom
// The Artist and Label tabs' states (decisions §60).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CatalogData, CatalogView } from '../../hooks/useCatalog';
import type { CatalogRow } from '../../shared/catalog';
import type { NoticeItem } from '../../ui';
import { CatalogList } from './CatalogList';
import type { CatalogOrder } from './catalogOrder';

function row(
  matchKey: `a${number}`,
  reason: CatalogRow['reason'],
  extra: Partial<CatalogRow> = {},
): CatalogRow {
  return {
    matchKey,
    title: `Title ${matchKey}`,
    artist: 'Neil Landstrumm',
    label: null,
    url: `https://neillandstrumm.bandcamp.com/album/${matchKey}`,
    coverUrl: null,
    reason,
    soldOn: null,
    owned: false,
    heard: false,
    hide: { band: null, label: null },
    pageRank: null,
    releasedAt: null,
    ...extra,
  };
}

let container: HTMLElement;
let root: Root;
let retried = 0;

beforeEach(() => {
  ordered = [];
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  retried = 0;
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const base = { kind: 'artist' as const, releaseKey: 'a1' as const, rows: [] };

let ordered: string[] = [];

function render(view: CatalogView, wait: NoticeItem | null = null, order: CatalogOrder = 'best') {
  act(() =>
    root.render(
      <CatalogList
        kind="artist"
        view={view}
        wait={wait}
        retry={() => retried++}
        order={order}
        onOrderChange={(next) => ordered.push(next)}
        actions={{
          source: 'artist',
          hide: () => {},
          setHeard: () => {},
          wishlist: {
            heart: () => ({ on: false, status: 'idle' }),
            toggle: () => {},
            prompt: null,
            closePrompt: () => {},
          },
          cart: { line: () => ({ inCart: false, status: 'idle' }), toggle: () => {} },
        }}
      />,
    ),
  );
}

const ready = (data: CatalogData): CatalogView => ({ state: 'ready', data, loadedAt: 0 });
const text = () => container.textContent ?? '';
const titles = () =>
  [...container.querySelectorAll<HTMLAnchorElement>('a[title]')].map((a) => a.textContent);

describe('CatalogList', () => {
  it('says which read it waits for', () => {
    render(
      ready({
        ...base,
        state: 'reading',
        step: { kind: 'bands', text: 'Neil Landstrumm' },
        queued: true,
      }),
    );
    expect(text()).toContain('Finding Neil Landstrumm on Bandcamp…');
  });

  it('offers Try again when the read stopped', () => {
    render(
      ready({ ...base, state: 'reading', step: { kind: 'albums', text: 'x' }, queued: false }),
    );
    expect(text()).toContain('Couldn’t read this catalogue');
    const button = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === 'Try again',
    );
    act(() => button?.click());
    expect(retried).toBe(1);
  });

  it('waits, with why, while the scanner is held up', () => {
    render(
      ready({ ...base, state: 'reading', step: { kind: 'albums', text: 'x' }, queued: true }),
      { id: 'backoff', tone: 'warning', title: 'Queue paused.', detail: 'Resumes at 12:40.' },
    );
    expect(text()).toContain('Resumes at 12:40.');
    expect(text()).not.toContain('Couldn’t read');
  });

  it('says when nothing else was found', () => {
    render(ready({ ...base, state: 'ready', name: 'Neil Landstrumm', ambiguous: false, rows: [] }));
    expect(text()).toContain('No other releases by Neil Landstrumm found on Bandcamp');
  });

  it('lists every release in one list, with reasons, badges and the shared-name notice', () => {
    render(
      ready({
        ...base,
        state: 'ready',
        name: 'Stasis',
        ambiguous: true,
        rows: [
          row('a2', { kind: 'bought', owners: 3, crateMates: 1 }, { soldOn: 'mord' }),
          row('a3', { kind: 'owners', owners: 12 }, { owned: true }),
          row('a4', { kind: 'unscanned' }),
        ],
      }),
    );
    expect(container.querySelectorAll('h3')).toHaveLength(0);
    expect(titles()).toEqual(['Title a2', 'Title a3', 'Title a4']);
    expect(text()).toContain('Several artists are called Stasis on Bandcamp');
    expect(text()).toContain('3 buyers of this release have it, 1 is your crate mate');
    expect(text()).toContain('12 owners known');
    expect(text()).toContain('on mord');
    expect(text()).toContain('Owned');
  });

  it('orders by release date on Latest, and reports a switch', () => {
    const rows = [
      row('a2', { kind: 'bought', owners: 3, crateMates: 0 }, { releasedAt: 1 }),
      row('a3', { kind: 'unscanned' }, { releasedAt: 3 }),
      row('a4', { kind: 'unscanned' }),
    ];
    render(
      ready({ ...base, state: 'ready', name: 'Stasis', ambiguous: false, rows }),
      null,
      'latest',
    );
    expect(titles()).toEqual(['Title a3', 'Title a2', 'Title a4']);
    const best = container.querySelector<HTMLInputElement>('input[value="best"]');
    act(() => best?.click());
    expect(ordered).toEqual(['best']);
  });
});
