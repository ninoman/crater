// Builds a year's Wrapped summary from the database (decisions §44), cached until your own sync
// changes what it counts.

import { countPurchases, type CraterDb, getMe, loadWrappedRows } from '../../db';
import { buysIn } from '../../scoring/wrapped/context';
import { MIN_BUYS, summarizeWrapped } from '../../scoring/wrapped/summary';
import type { WrappedResult } from '../../shared/wrappedResult';
import { toWrappedInput } from './input';
import { purchasesTried } from './waiting';
import { storyReady } from './waitView';

interface Cached {
  stamp: string;
  result: WrappedResult;
}

export interface WrappedBuilder {
  get(year: number): Promise<WrappedResult>;
}

/**
 * A builder with its own cache. A year's result is kept while your last sync time and purchase
 * count stay the same: a sync that adds purchases, or any later sync, rebuilds it.
 */
export function wrappedBuilder(
  db: CraterDb,
  now: () => number,
  timeZone: () => string = () => Intl.DateTimeFormat().resolvedOptions().timeZone,
): WrappedBuilder {
  const cache = new Map<number, Cached>();
  return {
    async get(year) {
      const me = await getMe(db);
      // The page waits on this: before a sync has read your purchases, as after an import (§52).
      if (!me || !storyReady(me, purchasesTried(me.fanId))) {
        return { status: 'not-enough-data', reason: 'not-synced', buys: 0, needed: MIN_BUYS };
      }
      const stamp = `${me.fanId}:${me.syncedAt}:${await countPurchases(db, me.fanId)}`;
      const hit = cache.get(year);
      if (hit?.stamp === stamp) return hit.result;

      const rows = await loadWrappedRows(db, me.fanId, year);
      const input = toWrappedInput(rows, { year, now: now(), timeZone: timeZone() });
      const buys = buysIn(input.buys, year).length;
      const result: WrappedResult =
        buys < MIN_BUYS
          ? { status: 'not-enough-data', reason: 'too-few-buys', buys, needed: MIN_BUYS }
          : { status: 'ready', summary: summarizeWrapped(input) };
      cache.set(year, { stamp, result });
      return result;
    },
  };
}
