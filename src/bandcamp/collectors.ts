// Who else has a release, as "appears in N other collections" on your collection opens it:
// reviewers with their notes first, then the rest as avatars (decisions §34).

import type { FetchJson } from './collection';
import { parseItemKey } from './keys';
import { SUPPORTERS_FIRST_TOKEN, supportersRequest } from './requests';
import { rawSupportersResponse } from './schemas';
import type { ItemKey } from './types';
import { assertNotApiError, validate } from './validate';

export interface Collector {
  fanId: number;
  username: string;
  name: string;
  imageId: number | null;
  /** A reviewer's note; null for the rest. */
  why: string | null;
}

export interface Collectors {
  reviews: Collector[];
  thumbs: Collector[];
  /** More than shown; the release page lists them all. */
  more: boolean;
}

const REVIEWS = 3;
const THUMBS = 20;

async function fetchKind(
  fetchJson: FetchJson,
  kind: 'thumbs' | 'reviews',
  release: ItemKey,
  count: number,
) {
  const { type, tralbumId } = parseItemKey(release);
  const source = `tralbumcollectors/${kind}`;
  const json = await fetchJson(
    supportersRequest(kind, type, tralbumId, SUPPORTERS_FIRST_TOKEN, count),
  );
  return assertNotApiError(validate(rawSupportersResponse, json, source), source);
}

/** The first reviewers and buyers of `release`, leaving out `exceptFanId` (you). */
export async function fetchCollectors(
  fetchJson: FetchJson,
  release: ItemKey,
  exceptFanId: number,
): Promise<Collectors> {
  const [reviews, thumbs] = await Promise.all([
    fetchKind(fetchJson, 'reviews', release, REVIEWS),
    fetchKind(fetchJson, 'thumbs', release, THUMBS),
  ]);
  const toCollector = (raw: (typeof reviews.results)[number]): Collector => ({
    fanId: raw.fan_id,
    username: raw.username,
    name: raw.name || raw.username,
    imageId: raw.image_id ?? null,
    why: raw.why || null,
  });
  const reviewers = reviews.results.filter((raw) => raw.fan_id !== exceptFanId).map(toCollector);
  const reviewed = new Set(reviewers.map((collector) => collector.fanId));
  return {
    reviews: reviewers,
    // Reviews and thumbs should be disjoint (decisions §1); a reviewer in both shows once, with the note.
    thumbs: thumbs.results
      .filter((raw) => raw.fan_id !== exceptFanId && !reviewed.has(raw.fan_id))
      .map((raw) => ({ ...toCollector(raw), why: null })),
    more: reviews.more_available || thumbs.more_available,
  };
}
