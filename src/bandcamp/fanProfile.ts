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
 * The line is "<genre><separator> <count phrase>" in the viewer's language ("Electronic, 8 items
 * in common", "Electronic、8件のアイテムが共通"); the genre may be left out. The separator is a
 * comma of any script, but not one that groups digits ("1,234 items").
 */
const SEPARATOR = /[,，、،](?!\d{3}(?!\d))/;
/**
 * The count: digits with optional thousands groups (comma, dot, space), not glued to a Latin
 * letter, so a genre like "2000s" isn't one. Other languages put words or "件" right after it.
 */
const COUNT = /(\d+(?:[,.\s\u00a0\u202f]\d{3})*)(?![\dA-Za-z])/;

function text(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Reads the count from the header's genre line. Bandcamp leaves the count out when it's 0, so
 * a bare genre means 0. A separator with no number after it is text we don't know, and must not
 * be read as 0 (decisions §12).
 */
function inCommonFromHeader(html: string): number {
  const items = html.match(INFO_ITEMS);
  if (!items?.[1]) throw new ParserError('fan page', 'no info-items in the header');
  const line = items[1].match(GENRE_LINE);
  if (!line?.[1]) return 0;
  // NFKC turns fullwidth digits and commas into ASCII ones.
  const value = text(line[1]).normalize('NFKC');
  const separator = value.match(SEPARATOR);
  const phrase = separator ? value.slice((separator.index ?? 0) + 1) : value;
  const count = phrase.match(COUNT)?.[1];
  if (count !== undefined) return Number(count.replace(/\D/g, ''));
  if (separator) throw new ParserError('fan page', `unrecognised in-common line "${value}"`);
  return 0;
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
