// Whether the Wrapped page is waiting for your first sync right now (decisions §52). The page asks
// for its wait status every second; a few seconds without asking means it was closed.

const WAITING_FOR_MS = 5_000;
let askedAt = Number.NEGATIVE_INFINITY;

export function markWrappedWaiting(now: number): void {
  askedAt = now;
}

export const wrappedWaiting = (): boolean => Date.now() - askedAt < WAITING_FOR_MS;

/** The fan whose missing purchases a sync started by the page has finished trying to read. */
let purchasesTriedFor: number | null = null;

export function markPurchasesTried(fanId: number): void {
  purchasesTriedFor = fanId;
}

export const purchasesTried = (fanId: number): boolean => purchasesTriedFor === fanId;
