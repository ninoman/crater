// The posts your own fan page makes about your collection (hide, edit), which carry a crumb from
// that page inside their JSON body (decisions §33, §34).

import type { FetchJson } from './collection';
import { BandcampApiError } from './errors';
import { readDataAttribute } from './html';
import type { FetchText } from './release';
import { type BandcampRequest, signedInFanPageRequest } from './requests';
import { rawCrumbs, rawOwnerPostResponse } from './schemas';
import { validate } from './validate';

/** Bandcamp's own script retries an expired crumb twice, with the one the answer hands back. */
const CRUMB_RETRIES = 2;

/** `endpoint`'s crumb on a signed-in fan page, or null when the page has none (signed out). */
export function parseOwnerCrumb(html: string, endpoint: string): string | null {
  const json = readDataAttribute(html, 'crumbs');
  if (json === null) return null;
  return validate(rawCrumbs, json, 'data-crumbs')[endpoint] ?? null;
}

export type OwnerPost = { status: 'done' } | { status: 'signed-out' };

/** Reads your fan page signed in for the crumb, then posts; `ok: true` means done. */
export async function postWithOwnerCrumb(
  fetchers: { fetchText: FetchText; fetchJson: FetchJson },
  username: string,
  endpoint: string,
  request: (crumb: string) => BandcampRequest,
): Promise<OwnerPost> {
  let crumb = parseOwnerCrumb(await fetchers.fetchText(signedInFanPageRequest(username)), endpoint);
  for (let attempt = 0; crumb !== null; attempt++) {
    const response = validate(
      rawOwnerPostResponse,
      await fetchers.fetchJson(request(crumb)),
      endpoint,
    );
    if (response.ok === true) return { status: 'done' };
    if (response.error !== 'invalid_crumb' || !response.crumb || attempt >= CRUMB_RETRIES) {
      throw new BandcampApiError(endpoint);
    }
    crumb = response.crumb;
  }
  return { status: 'signed-out' };
}
