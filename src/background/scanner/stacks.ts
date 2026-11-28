// Reading a stack's releases in the background, within caps, so stacks can't eat the budget
// (decisions §32). The jobs carry the stack's id, so no stacks table is needed here.

import { isBandcampUrl, type ItemKey } from '../../bandcamp';
import {
  enqueue,
  getQueuedJob,
  releaseSeller,
  stackJobs,
  supportersFetchedAt,
  type CraterDb,
  type QueueJob,
} from '../../db';
import type { StackReadStatus, StackRelease, StackReleaseRead } from '../../shared/scan';
import type { StepEvent } from './context';
import { supportersAreFresh } from './freshness';
import { BACKGROUND } from './priority';

// Reasoned, not measured (decisions §32).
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

/** Stack jobs never wait below BACKGROUND: they're queued there and end at the quick read. */
async function readingJobs(db: CraterDb): Promise<QueueJob[]> {
  return stackJobs(db, BACKGROUND);
}

function stacksOf(jobs: QueueJob[]): Set<number> {
  return new Set(jobs.flatMap((job) => (job.stack === undefined ? [] : [job.stack])));
}

async function releaseRead(
  db: CraterDb,
  release: StackRelease,
  listedAt: Map<ItemKey, number>,
  readingFans: ReadonlySet<ItemKey | null>,
  now: number,
): Promise<StackReleaseRead> {
  const { itemKey, url } = release;
  if (readingFans.has(itemKey) || (await getQueuedJob(db, 'release', itemKey))) return 'reading';
  const fetchedAt = listedAt.get(itemKey);
  if (fetchedAt !== undefined && supportersAreFresh({ fetchedAt }, now)) return 'ready';
  // A custom domain is read through the API, which needs the seller (decisions §5).
  if (!isBandcampUrl(url) && (await releaseSeller(db, itemKey)) === null) return 'unreadable';
  return 'unread';
}

/** Queues up to STACK_RELEASES of the stack's unread releases. Returns how many. */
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
  const picked: StackRelease[] = [];
  for (const release of releases) {
    if (picked.length === STACK_RELEASES) break;
    if ((await releaseRead(db, release, listedAt, new Set(), now)) === 'unread') {
      picked.push(release);
    }
  }
  await enqueue(
    db,
    picked.map(({ itemKey, url }) => ({ kind: 'release', target: itemKey, url, stack: stackId })),
    BACKGROUND,
    now,
  );
  return picked.length;
}

/** Starts waiting stacks, first in line first, while fewer than STACKS_AT_ONCE read. */
export async function startWaitingStacks(
  db: CraterDb,
  line: StackLine,
  now: number,
  waiting?: WaitingStack[],
): Promise<void> {
  const left = waiting ?? (await line.load());
  const reading = stacksOf(await readingJobs(db));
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
export async function queueStackRead(
  db: CraterDb,
  line: StackLine,
  stackId: number,
  releases: StackRelease[],
  now: number,
): Promise<void> {
  if (stacksOf(await readingJobs(db)).has(stackId)) {
    await queueReleases(db, stackId, releases, now);
    return;
  }
  const waiting = await line.load();
  const place = waiting.findIndex((entry) => entry.stackId === stackId);
  if (place === -1) waiting.push({ stackId, releases });
  else waiting[place] = { stackId, releases };
  await startWaitingStacks(db, line, now, waiting);
}

/** A stack's job left the queue: the stack may be done, so the next one in line may start. */
export async function onStackStep(
  db: CraterDb,
  line: StackLine,
  job: QueueJob,
  event: StepEvent,
  now: number,
): Promise<void> {
  if (job.stack !== undefined && event === 'finished') await startWaitingStacks(db, line, now);
}

export async function stackReadStatus(
  db: CraterDb,
  line: StackLine,
  stackId: number,
  releases: StackRelease[],
  now: number,
  budgetSpent: boolean,
): Promise<StackReadStatus> {
  const [jobs, waiting, listedAt] = await Promise.all([
    readingJobs(db),
    line.load(),
    supportersFetchedAt(
      db,
      releases.map((release) => release.itemKey),
    ),
  ]);
  const readingFans = new Set(
    jobs.flatMap((job) => (job.kind === 'fan' && job.stack === stackId ? [job.via] : [])),
  );
  const counts = { ready: 0, reading: 0, unread: 0 };
  const reads: Record<ItemKey, StackReleaseRead> = {};
  for (const release of releases) {
    const read = await releaseRead(db, release, listedAt, readingFans, now);
    reads[release.itemKey] = read;
    counts[read === 'unreadable' ? 'unread' : read] += 1;
  }
  const place = waiting.findIndex((entry) => entry.stackId === stackId);
  return {
    releases: reads,
    ...counts,
    ahead: place === -1 ? 0 : stacksOf(jobs).size + place,
    waitingForBudget: budgetSpent && (counts.reading > 0 || place !== -1),
  };
}
