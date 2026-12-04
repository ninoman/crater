// Pass 1 of supporter ranking (decisions §12): a fan's profile page, read signed in, carries
// Bandcamp's own "N items in common" count. It's only in the rendered header, not in #pagedata.

import { ParserError } from './errors';
import { decodeEntities, readBlobById } from './html';
import type { FetchText } from './release';
import { fanProfileRequest } from './requests';
import { rawFanProfilePagedata } from './schemas';
import type { FanProfile } from './types';
import { validate } from './validate';

const INFO_ITEMS = /<ol class="info-items"\s*>([\s\S]*?)<\/ol>/;
const GENRE_LINE = /<li class="genre-wrapper">([\s\S]*?)<\/li>/;
/**
 * "Electronic, 8 items in common", or without the genre, in whatever language Bandcamp is set to
 * ("Jazz, 1 article en commun", "Metal、1件のアイテムが共通"). The genre is everything before the
 * first comma (ASCII, fullwidth or ideographic) and never starts with a digit, so an English
 * "1,234 items" isn't split at its thousands separator. The count is the first number after it,
 * whatever words come before, with its thousands separators (comma, dot or space) left in for
 * the caller.
 */
const IN_COMMON = /^(?:[^,，、\d][^,，、]*[,，、]\s*)?\D*(\d+(?:[,.\s\u00a0\u202f]\d{3})*)(?!\d)/;

function text(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Reads the count from the header's genre line. Bandcamp leaves the count out when it's 0, so
 * a line without a number means 0.
 */
function inCommonFromHeader(html: string): number {
  const items = html.match(INFO_ITEMS);
  if (!items?.[1]) throw new ParserError('fan page', 'no info-items in the header');
  const line = items[1].match(GENRE_LINE);
  if (!line?.[1]) return 0;
  const count = text(line[1]).match(IN_COMMON)?.[1];
  return count === undefined ? 0 : Number(count.replace(/\D/g, ''));
}

/** Parses a fan profile page (bandcamp.com/<username>) for pass 1. */
export function parseFanProfile(html: string): FanProfile {
  const json = readBlobById(html, 'pagedata');
  if (json === null) throw new ParserError('fan page', 'no #pagedata blob');
  const data = validate(rawFanProfilePagedata, json, '#pagedata');
  const { fan_data: fan } = data;
  const signedIn = data.identities.fan !== null;
  const compared = signedIn && fan.is_own_page !== true;
  return {
    fanId: fan.fan_id,
    username: fan.username,
    itemCount: data.collection_data.item_count,
    inCommon: compared ? inCommonFromHeader(html) : null,
    favouriteGenre: fan.fav_genre || null,
    location: fan.location || null,
    signedIn,
  };
}

export async function fetchFanProfile(fetchText: FetchText, username: string): Promise<FanProfile> {
  return parseFanProfile(await fetchText(fanProfileRequest(username)));
}
