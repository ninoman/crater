import { describe, expect, it } from 'vitest';
import { fixtureJson } from '../../tests/fixtures';
import type { BandcampRequest } from './requests';
import { fetchCollectors } from './collectors';

const REVIEWS = fixtureJson('tralbumcollectors-reviews-p2.json') as {
  results: { fan_id: number }[];
};
const THUMBS = fixtureJson('tralbumcollectors-thumbs-p2.json') as {
  results: { fan_id: number }[];
};

describe('fetchCollectors', () => {
  it('lists reviewers with their notes, then the other buyers, never you', async () => {
    const reviewer = REVIEWS.results[0]?.fan_id ?? 0;
    const me = REVIEWS.results[1]?.fan_id ?? 0;
    const asked: unknown[] = [];
    const fetchJson = async ({ url, init }: BandcampRequest) => {
      asked.push(JSON.parse(init.body as string));
      if (url.endsWith('/reviews')) return REVIEWS;
      // A reviewer among the thumbs is shown once, with the note.
      return {
        ...THUMBS,
        results: [{ ...THUMBS.results[0], fan_id: reviewer }, ...THUMBS.results],
      };
    };

    const collectors = await fetchCollectors(fetchJson, 'a123', me);

    expect(asked).toContainEqual(
      expect.objectContaining({ tralbum_type: 'a', tralbum_id: 123, count: 3 }),
    );
    expect(collectors.reviews.map((c) => c.fanId)).not.toContain(me);
    expect(collectors.reviews[0]).toMatchObject({ fanId: reviewer, why: expect.any(String) });
    expect(collectors.thumbs.map((c) => c.fanId)).not.toContain(reviewer);
    expect(collectors.thumbs.every((c) => c.why === null)).toBe(true);
    expect(collectors.more).toBe(true);
  });
});
