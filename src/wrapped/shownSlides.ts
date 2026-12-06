import type { ShownSlide, WrappedRelease, WrappedSlide, WrappedSummary } from '../shared/wrapped';

// A top list with nothing in it has no headline to show; the scorer should hide those already.
const hasContent = (slide: ShownSlide) => {
  switch (slide.kind) {
    case 'labels':
      return slide.labels.length > 0;
    case 'top-artists':
      return slide.artists.length > 0;
    case 'your-sound':
      return slide.genres.length > 0;
    default:
      return true;
  }
};

/** The slides the story plays: hidden ones (no data, too thin) sit out. */
export const shownSlides = (summary: WrappedSummary): ShownSlide[] =>
  summary.slides.filter(
    (slide: WrappedSlide): slide is ShownSlide => !slide.hidden && hasContent(slide),
  );

/** Every slide's covers in story order, each release once: the intro's and outro's pictures. */
export function yearCovers(slides: ShownSlide[], max: number): WrappedRelease[] {
  const seen = new Set<string>();
  return slides
    .flatMap((slide) => slide.covers)
    .filter((release) => !seen.has(release.itemKey) && seen.add(release.itemKey))
    .slice(0, max);
}
