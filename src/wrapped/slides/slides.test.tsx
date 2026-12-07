// @vitest-environment jsdom
// Slide backgrounds: the maintainer's picks for slides 1 and 2, and no cover repeated between a
// slide's foreground and its background (2026-12-07).
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type {
  BackedSlide,
  CrateMateSlide,
  WishlistSlide,
  WrappedRelease,
  YearInRecordsSlide,
} from '../../shared/wrapped';
import { sampleSummary } from '../sampleSummary.testdata';
import { Backed } from './Backed';
import { CrateMate } from './CrateMate';
import { Wishlist } from './Wishlist';
import { YearInRecords } from './YearInRecords';

vi.mock('../../hooks/useCoverTint', () => ({ useCoverTint: () => null }));

const release = (n: number): WrappedRelease => ({
  itemKey: `a${n}`,
  title: `Release ${n}`,
  artist: 'X',
  url: `https://x.bandcamp.com/album/${n}`,
  artId: n,
});
const sample = <K extends string>(kind: K) =>
  sampleSummary.slides.find((slide) => slide.kind === kind);

let container: HTMLElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (node: ReactNode) => act(() => root.render(node));
/** The art ids of the covers inside `selector`. */
const artIn = (selector: string) =>
  new Set(
    [...container.querySelectorAll(`${selector} img`)].map(
      (img) => img.getAttribute('src')?.match(/\/a(\d+)_/)?.[1],
    ),
  );

it('draws the opener on Midnight and Backed on Sunshine', () => {
  render(
    <YearInRecords
      slide={sample('year-in-records') as YearInRecordsSlide}
      year={2026}
      yearCovers={[]}
    />,
  );
  expect(container.querySelector('.wr-slide')?.className).toContain('wr-slide--midnight');
  render(<Backed slide={sample('backed') as BackedSlide} year={2026} />);
  const backed = container.querySelector('.wr-slide')?.className;
  expect(backed).toContain('wr-slide--sunshine');
  // Ink type on the yellow wash, like the other light slides.
  expect(backed).toContain('wr-slide--yellow');
});

it("keeps the crate's records out of the crate mate's background", () => {
  const slide: CrateMateSlide = {
    ...(sample('crate-mate') as CrateMateSlide),
    covers: [1, 2, 3, 4, 5].map(release),
    moreShared: [release(6)],
  };
  render(<CrateMate slide={slide} year={2026} yearCovers={[2, 7, 8].map(release)} />);
  expect(artIn('.wr-mates')).toEqual(new Set(['1', '2', '3', '4', '5']));
  // More shared records first, then your other buys; none from the crate.
  expect(artIn('.wr-drift')).toEqual(new Set(['6', '7', '8']));
});

it("leaves the waiting record out of the wishlist's wall", () => {
  const waiting = release(1);
  const slide: WishlistSlide = {
    ...(sample('wishlist') as WishlistSlide),
    covers: [waiting, release(2)],
    longestWaiting: { release: waiting, since: 0 },
  };
  render(<Wishlist slide={slide} year={2026} yearCovers={[release(9)]} />);
  expect(artIn('.wr-wall')).toEqual(new Set(['2']));
});

it('fills the wishlist wall with your buys when the waiting record is all there is', () => {
  const waiting = release(1);
  const slide: WishlistSlide = {
    ...(sample('wishlist') as WishlistSlide),
    covers: [waiting],
    longestWaiting: { release: waiting, since: 0 },
  };
  render(<Wishlist slide={slide} year={2026} yearCovers={[release(9)]} />);
  expect(artIn('.wr-wall')).toEqual(new Set(['9']));
});
