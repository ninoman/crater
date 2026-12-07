// The pure parts of saving a slide as an image (D45): its size, name and SVG wrapper.

/** An Instagram story frame. */
export const SLIDE_IMAGE = { width: 1080, height: 1920 } as const;

/** Marks the export's root; the CSS below hangs off it. */
export const EXPORT_CLASS = 'wr-export';

/**
 * Every animation already over when the image is drawn: the SVG image starts its own clock at 0,
 * so a negative delay lands each entrance on its last frame and each idle loop back at rest, as
 * `.wr-still` does on screen.
 */
export const EXPORT_CSS = `.${EXPORT_CLASS} *, .${EXPORT_CLASS} *::before, .${EXPORT_CLASS} *::after {
  animation-delay: -1s !important;
  animation-duration: 1ms !important;
  animation-iteration-count: 1 !important;
  transition: none !important;
}`;

/** `crater-wrapped-2027-top-artists.png`; `slide` is a slide kind or `collage`/`end`. */
export const slideImageName = (year: number, slide: string, extension = 'png'): string =>
  `crater-wrapped-${year}-${slide.replace(/[^a-z0-9-]+/gi, '-').toLowerCase()}.${extension}`;

/** Serialised XHTML wrapped in an SVG `foreignObject`, as a data URL an `<img>` can draw. */
export function svgImageUrl(xhtml: string): string {
  const { width, height } = SLIDE_IMAGE;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
