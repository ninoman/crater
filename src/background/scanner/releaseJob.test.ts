import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureJson, fixtureText } from '../../../tests/fixtures';
import {
  ParserError,
  SUPPORTERS_FIRST_TOKEN,
  parseApiRelease,
  type BandcampRequest,
} from '../../bandcamp';
import { CraterDb, getItem, putFollowing, upsertReleasePageItem, type ReleaseJob } from '../../db';
import { DEFAULT_SETTINGS } from '../../shared/settings';
import { BlockedHostError } from '../http';
import type { StepContext } from './context';
import { BACKGROUND, FOREGROUND, SEED, SEED_FANS, TAG_READS } from './priority';
import { runReleaseStep } from './releaseJob';

// Each test picks its own supporter cap.
const limits = vi.hoisted(() => ({ COLLECTION_BATCH_SIZE: 100, SUPPORTERS_PER_RELEASE: 500 }));
vi.mock('./readLimits', () => limits);
import { countMatchRows, seedOwnership } from '../../../tests/ownership';

const NOW = 1_800_000_000_000;
const PROMISES = 'a3149089081';

let db: CraterDb;
let requests: { kind: string; count: number; token: string }[];

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  requests = [];
});

afterEach(async () => {
  await db.delete();
});

function context(
  cap: number,
  thumbs = fixtureJson('tralbumcollectors-thumbs-p2.json'),
): StepContext {
  limits.SUPPORTERS_PER_RELEASE = cap;
  return {
    db,
    now: NOW,
    settings: DEFAULT_SETTINGS,
    fetchText: async () => fixtureText('album-page.html'),
    fetchJson: async ({ url, init }: BandcampRequest) => {
      const body = JSON.parse(init.body as string) as { count: number; token: string };
      const kind = url.endsWith('/thumbs') ? 'thumbs' : 'reviews';
      requests.push({ kind, count: body.count, token: body.token });
      return kind === 'thumbs' ? thumbs : fixtureJson('tralbumcollectors-reviews-p2.json');
    },
  };
}

function job(cursor: ReleaseJob['cursor'] = null): ReleaseJob {
  return {
    id: 1,
    kind: 'release',
    target: PROMISES,
    url: 'https://floatingpoints.bandcamp.com/album/promises',
    priority: 1,
    rank: 0,
    attempts: 0,
    nextAttemptAt: 0,
    cursor,
  };
}

describe('runReleaseStep', () => {
  it('reads only the page for a tag read', async () => {
    expect(await runReleaseStep(context(150), { ...job(), priority: TAG_READS })).toBeNull();

    const item = await getItem(db, PROMISES);
    expect(item?.tags.length).toBeGreaterThan(0);
    expect(item?.tagsRead).toBe(true);
    expect(requests).toEqual([]);
    expect(await db.releaseSupporters.get(PROMISES)).toBeUndefined();
    expect(await db.queue.count()).toBe(0);
  });

  it('saves the first page, then pages thumbs up to the cap', async () => {
    const ctx = context(150);

    const cursor = await runReleaseStep(ctx, job());
    expect(cursor).toEqual({
      thumbsToken: expect.stringMatching(/^1:\d+:\d+:0:1:0$/),
      reviewsToken: expect.stringMatching(/^1:\d+:\d+:1:1:0$/),
      collected: 86,
    });
    expect((await getItem(db, PROMISES))?.tags.length).toBeGreaterThan(0);

    expect(await runReleaseStep(ctx, job(cursor))).toBeNull();
    expect(requests).toEqual([{ kind: 'thumbs', count: 64, token: cursor?.thumbsToken }]);

    const supporters = await db.releaseSupporters.get(PROMISES);
    expect(supporters?.fanIds).toHaveLength(150);
    expect(supporters?.fetchedAt).toBe(NOW);
    expect(await db.fans.count()).toBe(150);
    expect(await countMatchRows(db, PROMISES)).toBe(150);
    const queued = await db.queue.toArray();
    expect(queued).toHaveLength(150);
    expect(queued.every((q) => q.kind === 'fan' && q.priority === 1)).toBe(true);
  });

  it('moves on to reviewers once thumbs run out', async () => {
    const thumbs = {
      ...(fixtureJson('tralbumcollectors-thumbs-p2.json') as object),
      more_available: false,
    };
    const ctx = context(500, thumbs);

    let cursor = await runReleaseStep(ctx, job());
    cursor = await runReleaseStep(ctx, job(cursor));
    expect(cursor).toMatchObject({ thumbsToken: null, collected: 186 });

    cursor = await runReleaseStep(ctx, job(cursor));
    expect(requests.map((r) => r.kind)).toEqual(['thumbs', 'reviews']);
    expect(cursor).toMatchObject({ thumbsToken: null, collected: 206 });
    expect(cursor?.reviewsToken).toMatch(/:1:1:0$/);
  });

  it("doesn't queue fans scanned in the last 30 days", async () => {
    const ctx = context(86);
    await runReleaseStep(ctx, job());
    const [first] = (await db.releaseSupporters.get(PROMISES))?.fanIds ?? [];
    await db.fans.update(first as number, { collectionFetchedAt: NOW - 1000, status: 'done' });
    await db.queue.clear();

    expect(await runReleaseStep(ctx, job())).toBeNull(); // the cap is reached on the first page
    expect(await db.queue.count()).toBe(85);
    expect((await db.fans.get(first as number))?.status).toBe('done');
  });

  it("queues fans at the release job's priority and place in line", async () => {
    await runReleaseStep(context(86), { ...job(), priority: BACKGROUND, nextAttemptAt: -500 });

    const queued = await db.queue.toArray();
    expect(queued).toHaveLength(86);
    expect(queued.every((q) => q.priority === BACKGROUND && q.nextAttemptAt === -500)).toBe(true);
  });

  it("queues a seed list's fans behind every seed list, due now", async () => {
    await runReleaseStep(context(86), { ...job(), priority: SEED, nextAttemptAt: -500 });

    const queued = await db.queue.toArray();
    expect(queued).toHaveLength(86);
    expect(queued.every((q) => q.priority === SEED_FANS && q.nextAttemptAt === 0)).toBe(true);
  });

  it('leaves out seed fans a recent profile says share too little with you', async () => {
    const seedJob = { ...job(), priority: SEED };
    await runReleaseStep(context(86), seedJob);
    const [first, second] = (await db.queue.toArray()).map((q) => Number(q.target));
    await db.queue.clear();
    await db.me.put({ id: 'self', fanId: 1, username: 'me', syncedAt: NOW });
    await db.fans.update(first as number, { inCommon: 0, profiledAt: NOW - 1000 });
    await db.fans.update(second as number, { inCommon: 1, profiledAt: NOW - 1000 });

    await runReleaseStep(context(86), seedJob);

    const queued = (await db.queue.toArray()).map((q) => Number(q.target));
    expect(queued).toHaveLength(85);
    expect(queued).not.toContain(first);
    expect(queued).toContain(second);
  });

  it('keeps page order, then ranks supporters by what they own of yours once the list is in', async () => {
    const ctx = context(86);
    await runReleaseStep(ctx, job());
    const fanIds = (await db.releaseSupporters.get(PROMISES))?.fanIds ?? [];
    const order = async () =>
      (await db.queue.orderBy('[priority+nextAttemptAt+rank]').toArray()).map((q) =>
        Number(q.target),
      );
    expect(await order()).toEqual(fanIds);
    expect((await db.queue.toArray()).every((q) => q.kind === 'fan' && q.via === PROMISES)).toBe(
      true,
    );

    const keen = fanIds[40] as number;
    await db.me.put({ id: 'self', fanId: 1, username: 'me', syncedAt: NOW });
    await seedOwnership(
      db,
      [1, keen].map((fanId) => ({
        fanId,
        itemKey: 'a5' as const,
        matchKey: 'a5' as const,
        source: 'collection' as const,
        addedAt: null,
      })),
    );
    await db.queue.clear();
    await runReleaseStep(ctx, job());

    expect(await order()).toEqual([keen, ...fanIds.filter((id) => id !== keen)]);
  });

  it('reads supporters you follow first, ahead of the best expected overlap', async () => {
    const ctx = context(86);
    await runReleaseStep(ctx, job());
    const fanIds = (await db.releaseSupporters.get(PROMISES))?.fanIds ?? [];
    const keen = fanIds[40] as number;
    const friend = fanIds[60] as number;
    await db.me.put({ id: 'self', fanId: 1, username: 'me', syncedAt: NOW });
    await seedOwnership(
      db,
      [1, keen].map((fanId) => ({
        fanId,
        itemKey: 'a5' as const,
        matchKey: 'a5' as const,
        source: 'collection' as const,
        addedAt: null,
      })),
    );
    await putFollowing(db, [
      {
        kind: 'fan',
        id: friend,
        name: 'Friend',
        url: '',
        imageId: null,
        location: null,
        followedAt: 0,
      },
    ]);
    await db.queue.clear();
    await runReleaseStep(ctx, job());

    const order = (await db.queue.orderBy('[priority+nextAttemptAt+rank]').toArray()).map((q) =>
      Number(q.target),
    );
    expect(order.slice(0, 2)).toEqual([friend, keen]);
  });

  it('refuses a page that is a different release than the job asked for', async () => {
    await expect(runReleaseStep(context(500), { ...job(), target: 'a1' })).rejects.toThrow(
      ParserError,
    );
  });
});

describe('a release on a custom domain', () => {
  const ALBUM = 'a450307620';
  const TRACK = 't1348592118';
  const fetched = () => {
    const urls: string[] = [];
    const ctx: StepContext = {
      ...context(500),
      fetchText: async ({ url }) => {
        urls.push(url);
        throw new TypeError('Failed to fetch');
      },
      fetchJson: async ({ url, init }) => {
        urls.push(url);
        if (url.endsWith('/thumbs') || url.endsWith('/reviews')) {
          return { results: [], more_available: false };
        }
        const { tralbum_type: type } = JSON.parse(init.body as string) as { tralbum_type: string };
        return fixtureJson(`tralbum_details-custom-domain${type === 't' ? '-track' : ''}.json`);
      },
    };
    return { ctx, urls };
  };
  const domainJob = (target: string, priority = 1): ReleaseJob => ({
    ...job(),
    target: target as ReleaseJob['target'],
    url: 'https://craigieknowes.com/album/sidewinder-ep',
    priority,
  });
  const storeRelease = (fixture: string) =>
    upsertReleasePageItem(db, parseApiRelease(fixtureJson(fixture)).item);

  it('reads it from the API and pages its supporters from the start, never the domain', async () => {
    await storeRelease('tralbum_details-custom-domain.json');
    const { ctx, urls } = fetched();

    const cursor = await runReleaseStep(ctx, domainJob(ALBUM));
    expect(cursor).toEqual({
      thumbsToken: SUPPORTERS_FIRST_TOKEN,
      reviewsToken: SUPPORTERS_FIRST_TOKEN,
      collected: 0,
    });
    await runReleaseStep(ctx, { ...domainJob(ALBUM), cursor });

    expect(urls).toEqual([
      'https://bandcamp.com/api/mobile/24/tralbum_details',
      'https://bandcamp.com/api/tralbumcollectors/2/thumbs',
    ]);
    expect((await getItem(db, ALBUM))?.tags).toContain('acid');
  });

  it("finds an album's seller through a track of it, and queues the album from a seed track", async () => {
    await storeRelease('tralbum_details-custom-domain-track.json');
    const { ctx, urls } = fetched();

    await runReleaseStep(ctx, domainJob(TRACK, SEED));
    expect((await db.queue.toArray()).map((queued) => queued.target)).toContain(ALBUM);
    await db.queue.clear();
    await runReleaseStep(ctx, { ...domainJob(ALBUM), url: 'https://craigieknowes.com' });

    expect(urls.every((url) => url.startsWith('https://bandcamp.com/api/'))).toBe(true);
    expect((await getItem(db, ALBUM))?.url).toBe('https://craigieknowes.com/album/sidewinder-ep');
  });

  it('drops the job without a request when its seller is unknown', async () => {
    const { ctx, urls } = fetched();

    await expect(runReleaseStep(ctx, domainJob(ALBUM))).rejects.toThrow(BlockedHostError);
    expect(urls).toEqual([]);
  });
});

describe('a seed job on your track', () => {
  const TRACK = 't3961474810';
  const trackJob = (priority: number): ReleaseJob => ({
    ...job(),
    target: TRACK,
    url: 'https://floatingpoints.bandcamp.com/track/movement-1',
    priority,
  });
  const trackContext = (): StepContext => ({
    ...context(10),
    fetchText: async () => fixtureText('track-page.html'),
  });

  it('queues its album too, whose buyers the track list leaves out', async () => {
    await runReleaseStep(trackContext(), trackJob(SEED));

    expect((await db.queue.toArray()).filter((queued) => queued.target === PROMISES)).toEqual([
      expect.objectContaining({
        kind: 'release',
        url: 'https://floatingpoints.bandcamp.com/album/promises',
        priority: SEED,
      }),
    ]);
  });

  it("doesn't when the album's supporters are fresh, or the track is just one you opened", async () => {
    await db.releaseSupporters.put({ itemKey: PROMISES, fanIds: [], fetchedAt: NOW });
    await runReleaseStep(trackContext(), trackJob(SEED));
    await db.releaseSupporters.delete(PROMISES);
    await runReleaseStep(trackContext(), trackJob(FOREGROUND));

    expect((await db.queue.toArray()).some((queued) => queued.target === PROMISES)).toBe(false);
  });
});
