// Reading a stack's releases in the background, within caps, so stacks can't eat the budget
// (decisions §36). The jobs carry the stack's id, so no stacks table is needed here.

import { isBandcampUrl, type ItemKey } from '../../bandcamp';
import {
  enqueue,
  enqueueAt,
  fanJob,
  getFans,
  getQueuedJob,
  releaseSeller,
  stackJobs,
  supportersFetchedAt,
  type CraterDb,
  type QueueJob,
} from '../../db';
import type { StackReadStatus, StackRelease, StackReleaseRead } from '../../shared/scan';
import type { StepEvent } from './context';
import { needsFanScan, supportersAreFresh } from './freshness';
import { supporterOrder } from './passZero';
import { BACKGROUND } from './priority';

// Reasoned, not measured (decisions §36).
/** Unread releases a stack queues per call; more wait for the next. */
export const STACK_RELEASES = 5;
/** Top-ranked supporters of each stack release that get a quick read. */
export const STACK_FANS = 100;
/** Stacks reading at once; others wait in line. */
export const STACKS_AT_ONCE = 3;

/** A stack waiting for one of the reading ones to finish. */
export interface WaitingStack {
  stackId: number;
  releases: StackRelease[];
}

/** The stacks waiting to read, first in line first. Kept across a killed worker. */
export interface StackLine {
  load(): Promise<WaitingStack[]>;
  save(line: WaitingStack[]): Promise<void>;
}

const STORAGE_KEY = 'stackLine';

export const chromeStackLine: StackLine = {
  async load() {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    return (stored[STORAGE_KEY] as WaitingStack[] | undefined) ?? [];
  },
  async save(line) {
    await chrome.storage.local.set({ [STORAGE_KEY]: line });
  },
};

// Stack jobs never wait below BACKGROUND: they're queued there and end at the quick read.

/**
 * Runs line edits one at a time: a finished job and a *Read these* both load, change and save
 * the line, and interleaved, one would drop the other's change.
 */
let lineTurn: Promise<unknown> = Promise.resolve();
function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const run = lineTurn.then(task, task);
  lineTurn = run.catch(() => undefined);
  return run;
}

function stacksOf(jobs: QueueJob[]): Set<number> {
  return new Set(jobs.flatMap((job) => (job.stack === undefined ? [] : [job.stack])));
}

async function releaseRead(
  db: CraterDb,
  release: StackRelease,
  listedAt: Map<ItemKey, number>,
  now: number,
): Promise<StackReleaseRead> {
  const { itemKey, url } = release;
  if (await getQueuedJob(db, 'release', itemKey)) return 'reading';
  const fetchedAt = listedAt.get(itemKey);
  if (fetchedAt !== undefined && supportersAreFresh({ fetchedAt }, now)) return 'ready';
  // A custom domain is read through the API, which needs the seller (decisions §5).
  if (!isBandcampUrl(url) && (await releaseSeller(db, itemKey)) === null) return 'unreadable';
  return 'unread';
}

/**
 * A stack's list (decisions §36): only its top-ranked supporters are read, quick reads only, so
 * a stack can't eat the budget. Returns how many still need a read.
 */
export async function queueStackFans(
  db: CraterDb,
  releaseKey: ItemKey,
  stack: number,
  priority: number,
  at: number,
  now: number,
): Promise<number> {
  const top = (await supporterOrder(db, releaseKey)).slice(0, STACK_FANS);
  const fans = await getFans(db, top);
  // A quick read leaves no fetch time, so it would look unread forever.
  // shortcut: a stack never re-reads a quick-read buyer; expire them if Lately goes stale.
  const stale = top.flatMap((fanId, i) =>
    fans[i]?.status !== 'quick' && needsFanScan(fans[i], now)
      ? [{ spec: { ...fanJob(fanId, releaseKey), stack }, at, rank: i + 1 }]
      : [],
  );
  await enqueueAt(db, stale, priority);
  return stale.length;
}

/**
 * Queues up to STACK_RELEASES of the stack's releases: unread ones get their list read first;
 * spare places go to ones listed already (say by the seed scan) but with buyers unread. Returns
 * how many.
 */
async function queueReleases(
  db: CraterDb,
  stackId: number,
  releases: StackRelease[],
  now: number,
): Promise<number> {
  const listedAt = await supportersFetchedAt(
    db,
    releases.map((release) => release.itemKey),
  );
  const reads = await Promise.all(
    releases.map((release) => releaseRead(db, release, listedAt, now)),
  );
  // Unread first: topping up read releases' stragglers mustn't use every place.
  const picked = releases.filter((_, i) => reads[i] === 'unread').slice(0, STACK_RELEASES);
  let buyersQueued = 0;
  for (const [i, release] of releases.entries()) {
    if (picked.length + buyersQueued >= STACK_RELEASES) break;
    if (
      reads[i] === 'ready' &&
      (await queueStackFans(db, release.itemKey, stackId, BACKGROUND, now, now)) > 0
    ) {
      buyersQueued += 1;
    }
  }
  await enqueue(
    db,
    picked.map(({ itemKey, url }) => ({ kind: 'release', target: itemKey, url, stack: stackId })),
    BACKGROUND,
    now,
  );
  return picked.length + buyersQueued;
}

/** Starts waiting stacks, first in line first, while fewer than STACKS_AT_ONCE read. */
export async function startWaitingStacks(
  db: CraterDb,
  line: StackLine,
  now: number,
  waiting?: WaitingStack[],
): Promise<void> {
  const left = waiting ?? (await line.load());
  const reading = stacksOf(await stackJobs(db, BACKGROUND));
  while (reading.size < STACKS_AT_ONCE) {
    const next = left.shift();
    if (!next) break;
    // A stack with nothing left to read is done at once and takes no place.
    if ((await queueReleases(db, next.stackId, next.releases, now)) > 0) reading.add(next.stackId);
  }
  await line.save(left);
}

/**
 * Reads a stack's unread releases: at once while it reads or a place is free, else it waits in
 * line, keeping its place if it already waits there.
 */
export function queueStackRead(
  db: CraterDb,
  line: StackLine,
  stackId: number,
  releases: StackRelease[],
  now: number,
): Promise<void> {
  return inTurn(async () => {
    if (stacksOf(await stackJobs(db, BACKGROUND)).has(stackId)) {
      await queueReleases(db, stackId, releases, now);
      return;
    }
    const waiting = await line.load();
    const place = waiting.findIndex((entry) => entry.stackId === stackId);
    if (place === -1) waiting.push({ stackId, releases });
    else waiting[place] = { stackId, releases };
    await startWaitingStacks(db, line, now, waiting);
  });
}

/** Deleted stacks leave the line, and their places go to the next ones. Their jobs are gone. */
export function forgetStacks(
  db: CraterDb,
  line: StackLine,
  stackIds: readonly number[],
  now: number,
): Promise<void> {
  return inTurn(async () => {
    const left = (await line.load()).filter((entry) => !stackIds.includes(entry.stackId));
    await startWaitingStacks(db, line, now, left);
  });
}

/**
 * A stack's job is done with it: finished, or a taken-over fan's quick read done ('read'), its
 * full scan back where it waited. The stack may be done, so the next one in line may start.
 */
export function stackStepDone(job: QueueJob, event: StepEvent): boolean {
  return job.stack !== undefined && event !== 'continued';
}

export async function onStackStep(
  db: CraterDb,
  line: StackLine,
  job: QueueJob,
  event: StepEvent,
  now: number,
): Promise<void> {
  if (stackStepDone(job, event)) await inTurn(() => startWaitingStacks(db, line, now));
}

/** Read status of several stacks, sharing one look at the queue and the line. */
export async function stackReadStatuses(
  db: CraterDb,
  line: StackLine,
  stacks: readonly WaitingStack[],
  now: number,
  budgetSpent: boolean,
): Promise<StackReadStatus[]> {
  const keys = [...new Set(stacks.flatMap(({ releases }) => releases.map((r) => r.itemKey)))];
  const [jobs, waiting, listedAt] = await Promise.all([
    stackJobs(db, BACKGROUND),
    line.load(),
    supportersFetchedAt(db, keys),
  ]);
  const reading = stacksOf(jobs).size;
  // Buyers left per release, whichever stack queued them: stacks sharing a release share its read.
  const buyersOf = new Map<ItemKey, number>();
  for (const job of jobs) {
    if (job.kind === 'fan' && job.via) buyersOf.set(job.via, (buyersOf.get(job.via) ?? 0) + 1);
  }
  return Promise.all(
    stacks.map(async ({ stackId, releases }): Promise<StackReadStatus> => {
      const counts = { ready: 0, reading: 0, unread: 0 };
      const reads: Record<ItemKey, StackReleaseRead> = {};
      let buyersLeft = 0;
      for (const release of releases) {
        const left = buyersOf.get(release.itemKey) ?? 0;
        buyersLeft += left;
        const read = left > 0 ? 'reading' : await releaseRead(db, release, listedAt, now);
        reads[release.itemKey] = read;
        counts[read === 'unreadable' ? 'unread' : read] += 1;
      }
      const place = waiting.findIndex((entry) => entry.stackId === stackId);
      return {
        releases: reads,
        ...counts,
        ahead: place === -1 ? 0 : reading + place,
        buyersLeft,
        waitingForBudget: budgetSpent && (counts.reading > 0 || place !== -1),
      };
    }),
  );
}
