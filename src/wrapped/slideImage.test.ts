import { describe, expect, it } from 'vitest';
import { EXPORT_CSS, slideImageName, svgImageUrl } from './slideImage';

describe('slideImageName', () => {
  it('names the file by year and slide', () => {
    expect(slideImageName(2027, 'top-artists')).toBe('crater-wrapped-2027-top-artists.png');
  });

  it('keeps the name file-safe', () => {
    expect(slideImageName(2027, 'Your Sound/2')).toBe('crater-wrapped-2027-your-sound-2.png');
  });
});

describe('svgImageUrl', () => {
  it('wraps the markup in a 1080×1920 foreignObject', () => {
    const svg = decodeURIComponent(
      svgImageUrl('<div xmlns="http://www.w3.org/1999/xhtml">#1 & more</div>'),
    );
    expect(svg).toMatch(/^data:image\/svg\+xml;charset=utf-8,<svg [^>]*width="1080" height="1920"/);
    expect(svg).toContain('<foreignObject x="0" y="0" width="100%" height="100%"><div');
    expect(svg).toContain('#1 & more');
  });
});

describe('EXPORT_CSS', () => {
  it('ends every animation before the first frame', () => {
    expect(EXPORT_CSS).toContain('animation-delay: -1s !important');
    expect(EXPORT_CSS).toContain('*::before');
  });
});
