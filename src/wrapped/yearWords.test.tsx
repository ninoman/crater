// @vitest-environment jsdom
// December says "this year"; January names the year that ended (D73).
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { sampleSummary } from './sampleSummary.testdata';
import { shownSlides } from './shownSlides';
import { Slide } from './slides/Slide';
import { yearWords } from './yearWords';

vi.mock('../hooks/useCoverTint', () => ({ useCoverTint: () => null }));
vi.mock('../hooks/useBandImages', () => ({ useBandImages: () => new Map() }));

const DECEMBER = new Date(2026, 11, 6);
const JANUARY = new Date(2027, 0, 2);

afterEach(() => vi.useRealTimers());

it('names the year only once it is over', () => {
  expect(yearWords(2026, DECEMBER)).toEqual({
    over: false,
    name: 'year',
    inYear: 'this year',
    lastYear: 'last year',
  });
  expect(yearWords(2026, JANUARY)).toEqual({
    over: true,
    name: '2026',
    inYear: 'in 2026',
    lastYear: 'in 2025',
  });
});

/** Every slide's text and aria-label, as the page and the saved pictures render them. */
function story(today: Date): string {
  vi.useFakeTimers();
  vi.setSystemTime(today);
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() =>
    root.render(
      shownSlides(sampleSummary).map((slide) => (
        <Slide key={slide.kind} slide={slide} year={2026} yearCovers={[]} />
      )),
    ),
  );
  const labels = [...container.querySelectorAll('article')].map((a) => a.ariaLabel);
  const text = `${labels.join(' ')} ${container.textContent}`;
  act(() => root.unmount());
  return text;
}

it('keeps "this year" on December slides and drops it in January', () => {
  expect(story(DECEMBER)).toMatch(/this year/i);
  const january = story(JANUARY);
  expect(january).not.toMatch(/this year|last year|your year\b|of the year\./i);
  expect(january).toContain('in 2026');
});
