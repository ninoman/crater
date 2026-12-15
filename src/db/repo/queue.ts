import type { ItemKey } from '../../bandcamp';
import type {
  CatalogJob,
  CraterDb,
  FanJob,
  FollowReleasesJob,
  QueueJob,
  ReleaseJob,
} from '../schema';

/** What to scan. A job is unique per kind and target. */
export type JobSpec =
  | Pick<ReleaseJob, 'kind' | 'target' | 'url' | 'stack'>
  | Pick<FanJob, 'kind' | 'target' | 'via' | 'stack'>
  | Pick<FollowReleasesJob, 'kind' | 'target'>
  | Pick<CatalogJob, 'kind' | 'target' | 'want'>;

/** A fan's scan, queued from `via`'s supporter list (null when no release queued it). */
export function fanJob(fanId: number, via: ItemKey | null = null): JobSpec {
  return { kind: 'fan', target: `${fanId}`, via };
}

/** What a queued job scans, without its progress, so it can be queued afresh. */
export function specOf(job: QueueJob): JobSpec {
  switch (job.kind) {
    case 'release':
      return { kind: job.kind, target: job.target, url: job.url, stack: job.stack };
    case 'fan':
      return { kind: job.kind, target: job.target, via: job.via, stack: job.stack };
    case 'followReleases':
      return { kind: job.kind, target: job.target };
    case 'catalog':
      return { kind: job.kind, target: job.target, want: job.want };
  }
}

/** Where a job waits in line within its priority, and its tie-break there. */
export interface JobPlace {
  spec: JobSpec;
  at: number;
  rank?: number;
}

function newJob({ spec, at, rank = 0 }: JobPlace, priority: number): QueueJob {
  const job = { ...spec, priority, rank, attempts: 0, nextAttemptAt: at, cursor: null } as QueueJob;
  if (job.stack === undefined) delete job.stack;
  return job;
}

/** Adds jobs that are due from `now`, skipping ones already queued (see enqueueAt). */
export function enqueue(
  db: CraterDb,
  specs: JobSpec[],
  priority: number,
  now: number,
): Promise<void> {
  return enqueueAt(
    db,
    specs.map((spec) => ({ spec, at: now })),
    priority,
  );
}

/**
 * Adds jobs, each due from its own `at`, which is also its place in line within the priority.
 * A duplicate only raises the existing job's priority, so its cursor and retry state survive.
 */
export async function enqueueAt(
  db: CraterDb,
  entries: JobPlace[],
  priority: number,
): Promise<void> {
  if (entries.length === 0) return;
  await db.transaction('rw', db.queue, async () => {
    const existing = await db.queue
      .where('[kind+target]')
      .anyOf(entries.map(({ spec }) => [spec.kind, spec.target]))
      .toArray();
    const byKey = new Map(existing.map((job) => [`${job.kind}:${job.target}`, job]));
    const fresh: QueueJob[] = [];
    for (const entry of entries) {
      const { spec } = entry;
      const key = `${spec.kind}:${spec.target}`;
      const job = byKey.get(key);
      if (!job) {
        const added = newJob(entry, priority);
        fresh.push(added);
        byKey.set(key, added);
      } else if (job.id !== undefined && priority < job.priority) {
        const takeOver = spec.kind === 'fan' && spec.stack !== undefined;
        // A started scan is past its quick read: a stack has nothing to gain from it.
        if (takeOver && job.cursor !== null) continue;
        await db.queue.update(job.id, (row) => {
          // A stack taking over a waiting fan tags it, so the stack can track it, and remembers
          // where its full scan goes back to after the quick read (decisions §36).
          if (takeOver && spec.kind === 'fan' && row.kind === 'fan' && row.stack === undefined) {
            row.stack = spec.stack;
            row.via = spec.via;
            row.resumeAt = row.priority;
          }
          row.priority = priority;
        });
      }
    }
    await db.queue.bulkAdd(fresh);
  });
}

export function getQueuedJob(
  db: CraterDb,
  kind: QueueJob['kind'],
  target: string,
): Promise<QueueJob | undefined> {
  return db.queue.where('[kind+target]').equals([kind, target]).first();
}

/**
 * The most urgent job that is due: lowest priority first, then earliest nextAttemptAt, then
 * lowest rank, then insertion order.
 */
export function nextJob(db: CraterDb, now: number): Promise<QueueJob | undefined> {
  return db.queue
    .orderBy('[priority+nextAttemptAt+rank]')
    .filter((job) => job.nextAttemptAt <= now)
    .first();
}

export async function completeJob(db: CraterDb, job: QueueJob): Promise<void> {
  if (job.id !== undefined) await db.queue.delete(job.id);
}

/** Counts a failed run. With `retryAt` the job waits until then, without it the job is dropped. */
export async function failJob(db: CraterDb, job: QueueJob, retryAt: number | null) {
  if (job.id === undefined) return;
  if (retryAt === null) await db.queue.delete(job.id);
  else await db.queue.update(job.id, { attempts: job.attempts + 1, nextAttemptAt: retryAt });
}

/** Where a multi-request job carries on, and optionally a new place in the queue. */
export interface JobProgress {
  cursor: NonNullable<QueueJob['cursor']>;
  rank?: number;
  priority?: number;
  /** The job is no longer the stack's: a taken-over fan going back to its full scan. */
  leaveStack?: true;
}

/** Saves how far a multi-request job got, so a killed worker resumes instead of restarting. */
export async function saveProgress(db: CraterDb, job: QueueJob, progress: JobProgress) {
  if (job.id === undefined) return;
  const { leaveStack, ...fields } = progress;
  if (!leaveStack) {
    await db.queue.update(job.id, fields);
    return;
  }
  await db.queue.update(job.id, (row) => {
    Object.assign(row, fields);
    untagFromStack(row);
  });
}

function untagFromStack(job: QueueJob): void {
  delete job.stack;
  if (job.kind === 'fan') delete job.resumeAt;
}

/**
 * Re-orders fan jobs within their place in line. Only jobs that haven't started (no cursor)
 * move: a started job already has its rank from what its first step learned.
 */
export async function rankFanJobs(db: CraterDb, ranks: Map<number, number>): Promise<void> {
  if (ranks.size === 0) return;
  await db.transaction('rw', db.queue, async () => {
    await db.queue
      .where('[kind+target]')
      .anyOf([...ranks.keys()].map((fanId) => ['fan', `${fanId}`]))
      .filter((job) => job.cursor === null)
      .modify((job) => {
        job.rank = ranks.get(Number(job.target)) ?? job.rank;
      });
  });
}

/** Moves fan jobs that haven't started to `priority`, in the order given. */
export async function promoteFans(
  db: CraterDb,
  fanIds: readonly number[],
  priority: number,
): Promise<void> {
  if (fanIds.length === 0) return;
  const ranks = new Map(fanIds.map((fanId, i) => [fanId, i + 1]));
  await db.transaction('rw', db.queue, async () => {
    await db.queue
      .where('[kind+target]')
      .anyOf(fanIds.map((fanId) => ['fan', `${fanId}`]))
      .filter((job) => job.cursor === null)
      .modify((job) => {
        job.priority = priority;
        job.rank = ranks.get(Number(job.target)) ?? job.rank;
      });
  });
}

/** Fans whose scan waits at `priority` and hasn't started, in queue order. */
export async function waitingFans(db: CraterDb, priority: number): Promise<number[]> {
  const jobs = await db.queue
    .where('[priority+nextAttemptAt+rank]')
    .between([priority, -Infinity, -Infinity], [priority, Infinity, Infinity])
    .filter((job) => job.kind === 'fan' && job.cursor === null)
    .toArray();
  return jobs.map((job) => Number(job.target));
}

/** Whether a job of this kind at `priority` is due by `now`, leaving out the job `except`. */
export async function hasDueJob(
  db: CraterDb,
  kind: QueueJob['kind'],
  priority: number,
  now: number,
  except?: number,
): Promise<boolean> {
  const job = await db.queue
    .where('[priority+nextAttemptAt+rank]')
    .between([priority, -Infinity, -Infinity], [priority, now, Infinity], true, true)
    .filter((job) => job.kind === kind && job.id !== except)
    .first();
  return job !== undefined;
}

/**
 * Makes one release the foreground scan: its job and its supporters' jobs move to `priority`,
 * and jobs already at that priority (an earlier release's) move back to `otherwise`.
 */
export async function focusRelease(
  db: CraterDb,
  release: ItemKey,
  supporterIds: number[],
  priority: number,
  otherwise: number,
): Promise<void> {
  const mine = new Set<string>([`release:${release}`, ...supporterIds.map((id) => `fan:${id}`)]);
  await db.transaction('rw', db.queue, async () => {
    await db.queue
      .where('[priority+nextAttemptAt+rank]')
      .between([priority, -Infinity, -Infinity], [priority, Infinity, Infinity])
      .filter((job) => !mine.has(`${job.kind}:${job.target}`))
      .modify({ priority: otherwise });
    await db.queue
      .where('[kind+target]')
      .anyOf([['release', release], ...supporterIds.map((id) => ['fan', `${id}`])])
      .modify({ priority });
  });
}

/**
 * Takes a release off the queue: its job and the fan scans its supporter list queued, wherever
 * they wait at `upTo` or more urgent. Fans in `keep` stay, since another open release needs them,
 * and so do a stack's jobs, which no tab owns (decisions §36). Returns how many jobs were removed.
 */
export function dropRelease(
  db: CraterDb,
  release: ItemKey,
  upTo: number,
  keep: ReadonlySet<number>,
): Promise<number> {
  return db.queue
    .where('[priority+nextAttemptAt+rank]')
    .between([-Infinity, -Infinity, -Infinity], [upTo, Infinity, Infinity], true, true)
    .filter(
      (job) =>
        job.stack === undefined &&
        (job.kind === 'release'
          ? job.target === release
          : job.kind === 'fan' && job.via === release && !keep.has(Number(job.target))),
    )
    .delete();
}

/**
 * Drops a stack's jobs, or only those of one release taken out of it: list reads and buyers'
 * reads. A job the stack took over goes back to where it waited instead (decisions §36).
 */
export function dropStackJobs(db: CraterDb, stackId: number, itemKey?: ItemKey): Promise<void> {
  return db.transaction('rw', db.queue, async () => {
    const jobs = await db.queue
      .filter(
        (job) =>
          job.stack === stackId &&
          (itemKey === undefined ||
            (job.kind === 'release' && job.target === itemKey) ||
            (job.kind === 'fan' && job.via === itemKey)),
      )
      .toArray();
    const restored = jobs.flatMap((job) => {
      if (job.kind !== 'fan' || job.resumeAt === undefined) return [];
      const back = { ...job, priority: job.resumeAt };
      untagFromStack(back);
      return [back];
    });
    await db.queue.bulkPut(restored);
    await db.queue.bulkDelete(
      jobs.flatMap((job) =>
        job.id === undefined || (job.kind === 'fan' && job.resumeAt !== undefined) ? [] : [job.id],
      ),
    );
  });
}

/** Every job a stack's read queued that waits at `upTo` or more urgent. */
export function stackJobs(db: CraterDb, upTo: number): Promise<QueueJob[]> {
  return db.queue
    .where('[priority+nextAttemptAt+rank]')
    .between([-Infinity, -Infinity, -Infinity], [upTo, Infinity, Infinity], true, true)
    .filter((job) => job.stack !== undefined)
    .toArray();
}

function jobsOfKind(db: CraterDb, kind: QueueJob['kind']) {
  return db.queue.where('[kind+target]').between([kind, ''], [kind, '￿']);
}

export async function countJobs(db: CraterDb): Promise<Record<QueueJob['kind'], number>> {
  const [release, fan, followReleases, catalog] = await Promise.all([
    jobsOfKind(db, 'release').count(),
    jobsOfKind(db, 'fan').count(),
    jobsOfKind(db, 'followReleases').count(),
    jobsOfKind(db, 'catalog').count(),
  ]);
  return { release, fan, followReleases, catalog };
}

/** Of these fans, the ones with a scan of any kind waiting in the queue. */
export async function queuedFans(db: CraterDb, fanIds: readonly number[]): Promise<Set<number>> {
  const jobs = await db.queue
    .where('[kind+target]')
    .anyOf(fanIds.map((fanId) => ['fan', `${fanId}`]))
    .toArray();
  return new Set(jobs.map((job) => Number(job.target)));
}

/** A crate mate to re-read from their newest purchase back to `since` (decisions §11). */
export interface LatestRead {
  fanId: number;
  since: number;
}

/**
 * Queues latest reads, ranked in the order given, all due from `at`. A fan who already has a
 * job keeps it: that scan reads their newest purchases anyway.
 */
export async function enqueueLatestReads(
  db: CraterDb,
  reads: readonly LatestRead[],
  priority: number,
  at: number,
): Promise<number> {
  if (reads.length === 0) return 0;
  return db.transaction('rw', db.queue, async () => {
    const queued = await queuedFans(
      db,
      reads.map((read) => read.fanId),
    );
    const jobs = reads.flatMap(({ fanId, since }, i): QueueJob[] =>
      queued.has(fanId)
        ? []
        : [
            {
              kind: 'fan',
              target: `${fanId}`,
              via: null,
              priority,
              rank: i + 1,
              attempts: 0,
              nextAttemptAt: at,
              cursor: { stage: 'latest', since, token: null, added: 0 },
            },
          ],
    );
    await db.queue.bulkAdd(jobs);
    return jobs.length;
  });
}

/** Moves every queued job of a kind up to `priority`. Jobs already more urgent stay put. */
export async function raiseJobs(
  db: CraterDb,
  kind: QueueJob['kind'],
  priority: number,
): Promise<void> {
  await jobsOfKind(db, kind)
    .filter((job) => job.priority > priority)
    .modify({ priority });
}

/** The targets of every queued job of a kind. */
export async function queuedTargets(db: CraterDb, kind: QueueJob['kind']): Promise<Set<string>> {
  return new Set((await jobsOfKind(db, kind).toArray()).map((job) => job.target));
}
