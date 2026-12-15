import type { FanRecord, ReleaseSupportersRecord } from '../../db';
import { DAY_MS } from '../../shared/time';

export const FAN_FRESH_MS = 30 * DAY_MS;
export const SUPPORTERS_FRESH_MS = 7 * DAY_MS;
/**
 * Fans no supporter list or scan has shown for this long are forgotten, crate mates aside
 * (decisions §9). Matches FAN_FRESH_MS: by then their collection would need a re-read anyway.
 */
export const FAN_FORGET_MS = FAN_FRESH_MS;

/** A fan needs a scan unless their collection was read in the last 30 days. */
export function needsFanScan(
  fan: Pick<FanRecord, 'collectionFetchedAt'> | undefined,
  now: number,
): boolean {
  const at = fan?.collectionFetchedAt ?? null;
  return at === null || now - at >= FAN_FRESH_MS;
}

/** A release's supporter list is reused for 7 days. */
export function supportersAreFresh(
  record: Pick<ReleaseSupportersRecord, 'fetchedAt'> | undefined,
  now: number,
): boolean {
  return record !== undefined && now - record.fetchedAt < SUPPORTERS_FRESH_MS;
}

/** A read of an artist's or label's catalogue is reused for 7 days, like supporter lists (decisions §60). */
export const CATALOG_FRESH_MS = 7 * DAY_MS;
/** The daily forget drops catalogue reads this old. */
export const CATALOG_FORGET_MS = 30 * DAY_MS;
