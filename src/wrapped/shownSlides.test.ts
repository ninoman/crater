import { describe, expect, it } from 'vitest';
import { sampleSummary } from './sampleSummary';
import { shownSlides } from './shownSlides';

describe('shownSlides', () => {
  it('plays every shown slide in order', () => {
    expect(shownSlides(sampleSummary)).toHaveLength(15);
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
