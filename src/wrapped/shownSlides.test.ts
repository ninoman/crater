import { describe, expect, it } from 'vitest';
import { sampleSummary } from './sampleSummary';
import { shownSlides } from './shownSlides';

describe('shownSlides', () => {
  it('plays every shown slide in order, leaving out found-through-Crater and the wishlist', () => {
    const kinds = shownSlides(sampleSummary).map((s) => s.kind);
    expect(kinds).toHaveLength(13);
    expect(kinds).not.toContain('found-through-crater');
    expect(kinds).not.toContain('wishlist');
  });

  it('leaves out hidden slides and empty top lists', () => {
    const summary = {
      ...sampleSummary,
      slides: [
        { kind: 'fridays' as const, hidden: true as const, reason: 'no-data' as const },
        { kind: 'labels' as const, hidden: false as const, track: [], covers: [], labels: [] },
        ...sampleSummary.slides.slice(0, 1),
      ],
    };
    expect(shownSlides(summary).map((s) => s.kind)).toEqual(['year-in-records']);
  });
});
