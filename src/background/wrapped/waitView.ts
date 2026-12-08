// The Wrapped page's wait status from a running sync, and how long is left (decisions §52). Pure.

import type { MeRecord } from '../../db';
import type { SyncingActivity } from '../../shared/sync';
import type { Reading, WaitPart, WaitStep, WrappedWait } from '../../shared/wrappedWait';

const PURCHASES_PER_REQUEST = 10;
/** Hidden items and gifts given, read after the collection: a page each, usually. */
const SIDE_LIST_REQUESTS = 2;
/** Bandcamp's answer on top of the paced wait. */
const REQUEST_MS = 500;

export interface WaitInput {
  activity: SyncingActivity | null;
  /** Your collection items stored so far. */
  owned: number;
  /** Your collection's size as Bandcamp counts it, if read. */
  collectionSize: number | null;
  collectionBatchSize: number;
  /** The mean paced wait between requests right now. */
  paceMs: number;
  throttled: boolean;
  stalled: boolean;
  now: number;
}

/**
 * Purchases is its own step. Collection stands for the rest: wishlist, followings, the collection,
 * then hidden items and gifts, all before the story.
 */
function partStatus(activity: SyncingActivity | null, part: WaitPart): WaitStep['status'] {
  if (!activity) return 'next';
  if (activity.steps.includes(part) && activity.step !== part) return 'done';
  if (part === 'purchases') return activity.step === 'purchases' ? 'now' : 'next';
  return activity.step === 'purchases' || activity.step === 'seeding' ? 'next' : 'now';
}

/** Done parts first, then the one running, then the rest: the order they really run in. */
function orderedSteps(activity: SyncingActivity | null): WaitStep[] {
  const rank = { done: 0, now: 1, next: 2 };
  return (['collection', 'purchases'] as const)
    .map((part) => ({ part, status: partStatus(activity, part) }))
    .sort((a, b) => rank[a.status] - rank[b.status]);
}

function reading(activity: SyncingActivity | null, expected: number | null): Reading | null {
  switch (activity?.step) {
    case 'purchases':
      return { list: 'purchases', read: activity.purchasesFetched, expected };
    case 'collection':
      return { list: 'collection', read: activity.collectionFetched, expected };
    case 'wishlist':
      return { list: 'wishlist', read: activity.itemsFetched, expected: null };
    case 'following':
      return { list: 'following', read: activity.followingFetched, expected: null };
    default:
      return null;
  }
}

export function syncingWait(input: WaitInput): WrappedWait {
  const { activity, owned, collectionSize } = input;
  const steps = orderedSteps(activity);
  const collectionDone = steps.some((s) => s.part === 'collection' && s.status === 'done');
  // Each album or track you own is one purchase line; merch and gift cards add a few.
  const expected = collectionSize ?? (collectionDone ? owned : null);
  const retryInMs = activity?.retryAt ? Math.max(0, activity.retryAt - input.now) : null;
  return {
    state: 'syncing',
    steps,
    reading: reading(activity, expected),
    etaMs:
      expected === null
        ? null
        : remainingRequests(input, steps, expected) * requestMs(input) + (retryInMs ?? 0),
    retryInMs,
    slowed: input.throttled || input.stalled,
  };
}

function remainingRequests(input: WaitInput, steps: WaitStep[], expected: number): number {
  const left = (part: WaitPart) => steps.some((s) => s.part === part && s.status !== 'done');
  const { activity, collectionBatchSize: batch } = input;
  const purchases = left('purchases')
    ? Math.ceil(Math.max(0, expected - (activity?.purchasesFetched ?? 0)) / PURCHASES_PER_REQUEST)
    : 0;
  if (!left('collection')) return purchases;
  const started = (step: 'wishlist' | 'following' | 'collection') =>
    activity?.steps.includes(step) ?? false;
  // Wishlist and followings: short lists, about a page each.
  const shortLists = (started('wishlist') ? 0 : 1) + (started('following') ? 0 : 1);
  const collectionRead = started('collection') ? (activity?.collectionFetched ?? 0) : 0;
  const collection = Math.ceil(Math.max(0, expected - collectionRead) / batch);
  return purchases + shortLists + collection + SIDE_LIST_REQUESTS;
}

const requestMs = (input: WaitInput) => input.paceMs + REQUEST_MS;

/** No new item or purchase for this long reads as stalled. */
export const STALLED_AFTER_MS = 30_000;

export interface Progress {
  /** What the sync had read, as a string that changes whenever it reads more. */
  mark: string;
  /** When `mark` last changed. */
  at: number;
}

/** The progress seen so far, moved on if the sync read more since. */
export const trackProgress = (seen: Progress, mark: string, now: number): Progress =>
  mark === seen.mark ? seen : { mark, at: now };

export const isStalled = (seen: Progress, now: number) => now - seen.at > STALLED_AFTER_MS;

/**
 * The story plays once a finished sync has read your purchases. A backup from before purchases
 * were kept brings a finished sync without them, so that alone isn't enough. If a sync started
 * for them still couldn't read them, the story plays without money, as D51 left it.
 */
export const storyReady = (me: Pick<MeRecord, 'syncedAt' | 'purchasesRead'>, tried: boolean) =>
  me.syncedAt !== null && (me.purchasesRead === true || tried);
