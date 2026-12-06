// Wires the scan loop to Chrome: storage, alarms, tabs and the message handlers.

import {
  isBandcampUrl,
  RELEASE_PAGE_PATTERNS,
  type ItemKey,
  type ReleasePageItem,
} from '../../bandcamp';
import {
  clearAllData,
  countJobs,
  countScannedFans,
  collectionRows,
  db,
  dropRelease,
  enqueue,
  enqueueAt,
  focusRelease,
  getQueuedJob,
  getMe,
  getReleaseSupporters,
  releasesSupportedBy,
  upsertReleasePageItem,
  type QueueJob,
} from '../../db';
import { broadcastToTabs } from '../../shared/messages';
import type { ScannerStatus, ScanProgress, StackReadStatus, StackRelease } from '../../shared/scan';
import { loadSettings } from '../../shared/settings';
import { logError } from '../errorLog';
import { notifyWhenRoundEnds } from '../follows/notify';
import { fetchJson, fetchText } from '../http';
import { ownSyncSettled, type SyncResult } from '../meSync';
import { onFanScanned, onScanStep } from '../recommend';
import { budgetExhausted, usedToday } from './budget';
import type { StepEvent } from './context';
import { fanIdOf } from './fanJob';
import { queueFollowReads } from './followReleases';
import { supportersAreFresh } from './freshness';
import { queueLatelyRescans } from './latelyRescan';
import { rankSupporters } from './passZero';
import { releaseProgress } from './progress';
import { BACKGROUND, FOLLOW_RELEASES, FOREGROUND } from './priority';
import { drainQueue, type SchedulerDeps } from './scheduler';
import { brokenParser, withParserSuccess, type BrokenParser } from './parserHealth';
import { ownReleaseProgress, seedOwnReleases } from './seed';
import { queueTagReads } from './tagReads';
import { withImportPause } from './importPause';
import { chromeScannerStore, pauseFor, resumePatch } from './state';
import { closeTab, releasesInTabs, showReleaseInTab } from './releaseTabs';
import {
  chromeStackLine,
  forgetStacks,
  onStackStep,
  queueStackRead,
  stackReadStatuses,
  stackStepDone,
} from './stacks';
import { clearWatchedReleases, unwatchRelease, watchedReleases, watchRelease } from './watched';

export const SCANNER_ALARM = 'scanner';

/**
 * Sends progress for watched releases after each step, and re-scores them when a job ends or a
 * fan's collection becomes usable.
 */
async function reportProgress(job: QueueJob, event: StepEvent): Promise<void> {
  const changed = event !== 'continued';
  if (job.kind === 'followReleases') return;
  try {
    const releases: ItemKey[] =
      job.kind === 'release'
        ? [job.target]
        : changed
          ? await releasesSupportedBy(db, fanIdOf(job))
          : [];
    const watched = new Set(await watchedReleases());
    for (const key of releases.filter((release) => watched.has(release))) {
      const progress = await releaseProgress(db, key);
      await broadcastToTabs(RELEASE_PAGE_PATTERNS, 'scanProgress', progress);
      if (changed) await onScanStep(key, job.kind, progress);
    }
  } catch (error) {
    console.warn('crater: could not report scan progress', error);
  }
}

/** A stack job done with its release (the list's, or a buyer's via it). */
type StackReadListener = (stackId: number, release: ItemKey | null) => void;
let stackRead: StackReadListener = () => undefined;

/** Called when a stack's job is done, so its picks can be re-scored as its buyers come in. */
export function onStackRead(listener: StackReadListener): void {
  stackRead = listener;
}

const deps: SchedulerDeps = {
  db,
  fetchJson,
  fetchText,
  store: chromeScannerStore,
  loadSettings,
  now: Date.now,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random: Math.random,
  owner: crypto.randomUUID(),
  waitForOwnSync: ownSyncSettled,
  onStep: async (job, event) => {
    if (event === 'finished' && job.kind === 'fan') {
      onFanScanned().catch((error: unknown) =>
        console.warn('crater: could not check crate mates', error),
      );
    }
    if (event === 'finished' && job.kind === 'followReleases') {
      notifyWhenRoundEnds().catch((error: unknown) =>
        console.warn('crater: could not notify about follows', error),
      );
    }
    await onStackStep(db, chromeStackLine, job, event, Date.now());
    if (job.stack !== undefined && stackStepDone(job, event)) {
      stackRead(
        job.stack,
        job.kind === 'release' ? job.target : job.kind === 'fan' ? job.via : null,
      );
    }
    await reportProgress(job, event);
  },
  logError,
};

let running: Promise<void> | null = null;
let again = false;

/** Starts the loop, or makes the running one go round again once it would stop. */
export function kickScanner(): void {
  if (running) {
    again = true;
    return;
  }
  running = (async () => {
    do {
      again = false;
      await drainQueue(deps);
    } while (again);
  })()
    .catch((error: unknown) => console.error('crater: scanner stopped', error))
    .finally(() => {
      running = null;
    });
}

/** The once-a-minute wake-up that resumes the loop after a pause or a killed worker. */
export async function ensureScannerAlarm(): Promise<void> {
  // Re-creating it on every wake-up would keep pushing the first tick back.
  if (!(await chrome.alarms.get(SCANNER_ALARM))) {
    await chrome.alarms.create(SCANNER_ALARM, { periodInMinutes: 1 });
  }
}

// Opens and closes read-modify-write the session-stored tab map and watched list, so overlapping
// ones (restored tabs) would erase each other's entries. A failed call must not stall the next.
let tabWork: Promise<unknown> = Promise.resolve();
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const run = tabWork.then(task);
  tabWork = run.catch(() => {});
  return run;
}

export function openRelease(
  item: ReleasePageItem,
  tabId: number | undefined,
): Promise<ScanProgress> {
  return oneAtATime(() => openReleaseNow(item, tabId));
}

async function openReleaseNow(
  item: ReleasePageItem,
  tabId: number | undefined,
): Promise<ScanProgress> {
  const { itemKey, url } = item;
  if (!isBandcampUrl(url)) throw new Error(`Not a bandcamp.com release: ${url}`);
  const now = Date.now();
  if (tabId !== undefined) {
    const left = await showReleaseInTab(tabId, itemKey);
    if (left) await dropOpenedRelease(left);
  }
  // The open page already tells us about the release, so scoring needn't wait for its job.
  await upsertReleasePageItem(db, item);
  await watchRelease(itemKey);
  const supporters = await getReleaseSupporters(db, itemKey);
  if (!supportersAreFresh(supporters, now)) {
    await enqueue(db, [{ kind: 'release', target: itemKey, url }], FOREGROUND, now);
  } else {
    // What we know has grown since the list came in, so rank its waiting fans again.
    await rankSupporters(db, itemKey);
  }
  await focusRelease(db, itemKey, supporters?.fanIds ?? [], FOREGROUND, BACKGROUND);
  kickScanner();
  return releaseProgress(db, itemKey);
}

/** A tab closed: the release it showed leaves the queue unless another tab still shows it. */
export function closeReleaseTab(tabId: number): Promise<void> {
  return oneAtATime(async () => {
    const left = await closeTab(tabId);
    if (left) await dropOpenedRelease(left);
  });
}

/**
 * Takes a release no tab shows any more off the queue, with the fans its list queued. Your own
 * releases stay, since the seed would only queue them again. Fans another open release lists
 * stay too.
 */
async function dropOpenedRelease(release: ItemKey): Promise<void> {
  await unwatchRelease(release);
  const me = await getMe(db);
  if (me) {
    const own = (await collectionRows(db, me.fanId)).flatMap((row) => [row.itemKey, row.matchKey]);
    if (own.includes(release)) return;
  }
  const others = (await releasesInTabs()).filter((key) => key !== release);
  const lists = await Promise.all(others.map((key) => getReleaseSupporters(db, key)));
  const keep = new Set(lists.flatMap((list) => list?.fanIds ?? []));
  await dropRelease(db, release, BACKGROUND, keep);
}

/**
 * Reads a stack's unread releases in the background, within caps (decisions §36): up to 5 per
 * call, each one's top 100 supporters with quick reads only, at most 3 stacks at once.
 */
export async function readStack(stackId: number, releases: StackRelease[]): Promise<void> {
  await queueStackRead(db, chromeStackLine, stackId, releases, Date.now());
  kickScanner();
}

export async function getStackReadStatuses(
  stacks: readonly { stackId: number; releases: StackRelease[] }[],
): Promise<StackReadStatus[]> {
  const [state, settings] = await Promise.all([chromeScannerStore.load(), loadSettings()]);
  const now = Date.now();
  const spent = budgetExhausted(state.budget, settings.dailyRequestBudget, now);
  return stackReadStatuses(db, chromeStackLine, stacks, now, spent);
}

export async function getStackReadStatus(
  stackId: number,
  releases: StackRelease[],
): Promise<StackReadStatus> {
  const [status] = await getStackReadStatuses([{ stackId, releases }]);
  if (!status) throw new Error('One stack in, one status out.');
  return status;
}

/** Deleted stacks: their places in the reading line go to the next ones. */
export async function forgetStackReads(stackIds: readonly number[]): Promise<void> {
  if (stackIds.length === 0) return;
  await forgetStacks(db, chromeStackLine, stackIds, Date.now());
  kickScanner();
}

/**
 * After a sync of your own collection, queues your releases' supporters (decisions §5). A full
 * sync seeds every release you own, an incremental one only what it added.
 */
export async function seedFromSync({ me, mode, added }: SyncResult): Promise<void> {
  // Before the seed, which takes over the same releases at its own priority when it's on.
  const tagReads = await queueTagReads(db, me.fanId, Date.now());
  const only = mode === 'incremental' ? new Set(added) : undefined;
  const seeded =
    (await loadSettings()).seedFromCollection && only?.size !== 0
      ? await seedOwnReleases(db, me.fanId, Date.now(), only)
      : 0;
  if (tagReads + seeded > 0) kickScanner();
}

/** Queues latest reads of the top lately crate mates that are due (decisions §11). */
export async function rescanLatelyCrateMates(): Promise<void> {
  if ((await queueLatelyRescans(db, await loadSettings(), Date.now())) > 0) kickScanner();
}

/** Queues the weekly reads of your follows that are due (decisions §23). */
export async function queueFollowReleases(): Promise<void> {
  if ((await queueFollowReads(db, FOLLOW_RELEASES, Date.now())) > 0) kickScanner();
}

/** The follows tab opened: its reads, due or waiting, go ahead of the seed backlog. */
export async function openFollowsDigest(now: number): Promise<void> {
  await queueFollowReads(db, BACKGROUND, now);
  kickScanner();
}

export async function getScannerStatus(): Promise<ScannerStatus> {
  const [state, settings, queued, fansScanned, me] = await Promise.all([
    chromeScannerStore.load(),
    loadSettings(),
    countJobs(db),
    countScannedFans(db),
    getMe(db),
  ]);
  const ownReleases = me ? await ownReleaseProgress(db, me.fanId) : { scanned: 0, total: 0 };
  const broken = brokenParser(state.parserFailures);
  const now = Date.now();
  return {
    queued,
    fansScanned,
    ownReleases,
    requestsToday: usedToday(state.budget, now),
    dailyBudget: settings.dailyRequestBudget,
    paceFactor: state.pace.factor,
    pause: pauseFor(state, settings.dailyRequestBudget, now),
    online: navigator.onLine,
    lastError: state.lastError,
    parserError: broken?.failure.message ?? null,
    parserRetrying: broken !== null && (await isRetrying(broken)),
  };
}

/** The failed job is back in the queue: its next run says whether the parser still fails. */
async function isRetrying({ failure }: BrokenParser): Promise<boolean> {
  const spec = failure.retry?.spec;
  return spec !== undefined && (await getQueuedJob(db, spec.kind, spec.target)) !== undefined;
}

/** Earlier than any job's nextAttemptAt, including the seed backlog's (decisions §5). */
const FRONT_OF_LINE = Number.MIN_SAFE_INTEGER;

/**
 * Queues the job that broke the parser again, first in line at its own priority, so a seed list
 * still queues its fans as seed fans. A pass clears the banner, a failure renews it. A failure
 * stored without its job can't be retried, so it's cleared and has to fail again to come back.
 */
export async function retryBrokenParser(): Promise<void> {
  const state = await chromeScannerStore.load();
  const broken = brokenParser(state.parserFailures);
  if (!broken) return;
  const { retry } = broken.failure;
  if (retry) {
    await enqueueAt(db, [{ spec: retry.spec, at: FRONT_OF_LINE }], retry.priority);
  } else {
    await chromeScannerStore.save({
      parserFailures: withParserSuccess(state.parserFailures, broken.kind),
    });
  }
  kickScanner();
}

/** Stops the scanner after the request in flight, until resumed. Survives a restart. */
export async function pauseScanner(): Promise<void> {
  await chromeScannerStore.save({ paused: true });
}

export async function resumeScanner(): Promise<void> {
  await chromeScannerStore.save(resumePatch(await chromeScannerStore.load()));
  kickScanner();
}

/**
 * Wipes the database and the scanner's errors. Settings, your pause and today's budget stay:
 * they're about how politely to scan, not what was scanned.
 */
export async function clearScanData(): Promise<void> {
  await clearAllData(db);
  await clearWatchedReleases();
  await chromeStackLine.save([]);
  await chromeScannerStore.save({ lastError: null, parserFailures: {} });
}

/** After an import: queue-side leftovers from the old data no longer apply. Pause and budget stay. */
export async function resetScanDataAfterImport(): Promise<void> {
  await clearWatchedReleases();
  await chromeStackLine.save([]);
  await chromeScannerStore.save({ lastError: null, parserFailures: {} });
}

/** Runs a database import with the scanner stopped, under its own flag. */
export function whileScannerPausedForImport<T>(work: () => Promise<T>): Promise<T> {
  return withImportPause(
    {
      store: chromeScannerStore,
      now: Date.now,
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      ownSyncSettled,
      resume: kickScanner,
    },
    work,
  );
}
