import { describe, expect, it } from 'vitest';
import { sampleSummary } from './sampleSummary.testdata';
import { shownSlides, storyTracks } from './shownSlides';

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

describe('storyTracks', () => {
  it('gives each slide its track and keeps the closer going through the outro and end card', () => {
    const slides = shownSlides(sampleSummary);
    const tracks = storyTracks(slides);
    expect(tracks).toHaveLength(slides.length + 2);
    expect(tracks.slice(0, slides.length)).toEqual(slides.map((s) => s.track));
    expect(tracks.slice(-2)).toEqual([[], []]);
  });
});
