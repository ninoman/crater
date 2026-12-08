import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureText } from '../../../tests/fixtures';
import { parseReleasePage, type ReleasePageItem } from '../../bandcamp';
import { db } from '../../db';
import { readStack } from '../stacks';
import { closeReleaseTab, openRelease } from './index';
import { releasesInTabs } from './releaseTabs';
import { watchedReleases } from './watched';

// Keeps the scan loop from running; only the tab bookkeeping is under test.
vi.mock('./scheduler', () => ({ drainQueue: async () => {} }));

const album = parseReleasePage(fixtureText('album-page.html')).item;
const release = (n: number): ReleasePageItem => ({
  ...album,
  itemKey: `a${n}`,
  url: `https://artist.bandcamp.com/album/r${n}`,
});

beforeEach(async () => {
  await db.queue.clear();
  const session = new Map<string, unknown>();
  const local = new Map<string, unknown>();
  // A real storage call yields to other messages, so reads must not resolve instantly.
  const tick = () => new Promise((resolve) => setTimeout(resolve, 1));
  vi.stubGlobal('chrome', {
    storage: {
      session: {
        get: async (key: string) => {
          const found = session.has(key) ? { [key]: session.get(key) } : {};
          await tick();
          return found;
        },
        set: async (items: Record<string, unknown>) => {
          await tick();
          for (const [key, value] of Object.entries(items)) session.set(key, value);
        },
      },
      local: {
        get: async (key: string) => (local.has(key) ? { [key]: local.get(key) } : {}),
        set: async (items: Record<string, unknown>) => {
          for (const [key, value] of Object.entries(items)) local.set(key, value);
        },
      },
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('overlapping release tabs', () => {
  it('records both tabs and watches both releases when two open at once', async () => {
    await Promise.all([openRelease(release(1), 1), openRelease(release(2), 2)]);

    expect((await releasesInTabs()).sort()).toEqual(['a1', 'a2']);
    expect((await watchedReleases()).sort()).toEqual(['a1', 'a2']);
  });

  it('keeps an open that overlaps a close', async () => {
    await openRelease(release(1), 1);

    await Promise.all([closeReleaseTab(1), openRelease(release(2), 2)]);

    expect(await releasesInTabs()).toEqual(['a2']);
    expect(await watchedReleases()).toEqual(['a2']);
  });
});

describe('a stack and release tabs', () => {
  it("keeps a stack's jobs when the tab showing one of its releases closes", async () => {
    await readStack(7, [release(1), release(2)]);
    await openRelease(release(1), 1);
    await openRelease(release(3), 2);

    await closeReleaseTab(1);
    await closeReleaseTab(2);

    const left = await db.queue.toArray();
    expect(left.map((job) => [job.target, job.stack])).toEqual([
      ['a1', 7],
      ['a2', 7],
    ]);
  });
});
