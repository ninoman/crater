// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Row } from './Row';
import { VirtualRowList } from './VirtualRowList';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

async function render(count: number, activeKey: string | null = null) {
  // jsdom has no layout: give everything a size, so the virtualizer has a viewport.
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(100);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(360);
  const body = document.createElement('div');
  body.className = 'dh-panel__body';
  body.scrollTo = () => {};
  document.body.append(body);
  const root = createRoot(body);
  const rows = Array.from({ length: count }, (_, i) => `row-${i}`);
  act(() =>
    root.render(
      <VirtualRowList label="Rows" rows={rows} keyOf={(row) => row} activeKey={activeKey}>
        {(row) => <Row key={row} title={row} playback={row === activeKey ? 'playing' : null} />}
      </VirtualRowList>,
    ),
  );
  await act(async () => {});
  const shown = [...body.querySelectorAll('.dh-row__title')].map((el) => el.textContent);
  const marked = [...body.querySelectorAll('.dh-row--playing .dh-row__title')].map(
    (el) => el.textContent,
  );
  act(() => root.unmount());
  return { shown, marked };
}

describe('VirtualRowList', () => {
  it('renders a short list whole', async () => {
    expect((await render(59)).shown).toHaveLength(59);
  });

  it('renders only part of a long list, with its first and last rows', async () => {
    const { shown } = await render(500);
    expect(shown.length).toBeLessThan(40);
    expect(shown).toContain('row-0');
    expect(shown).toContain('row-499');
    expect(shown).not.toContain('row-300');
  });

  it('keeps the playing row rendered wherever it is', async () => {
    expect((await render(500, 'row-300')).shown).toContain('row-300');
  });

  it('marks the playing row in a long list', async () => {
    expect((await render(500, 'row-300')).marked).toEqual(['row-300']);
  });
});
