import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CollectionItem, ItemKey, Supporter } from '../bandcamp';
import {
  CraterDb,
  createTag,
  finishFanScan,
  markQuickRead,
  putOwnership,
  saveReleaseSupporters,
  upsertCollectionItems,
  upsertSupporterFans,
} from '../db';
import type { StackReadStatus, StackRelease } from '../shared/scan';
import { stackHandlers, type StackHandlers } from './stackHandlers';

const ME = 1;
const NOW = 1_800_000_000_000;
const DAY = 86_400_000;
const sender = {} as chrome.runtime.MessageSender;

let db: CraterDb;
let h: StackHandlers;
let reads: [number, ItemKey[]][];
let forgotten: number[];
let armed: number[];
let buyersLeft: number;

const status = (releases: StackRelease[]): StackReadStatus => ({
  releases: Object.fromEntries(releases.map((r) => [r.itemKey, 'ready'])),
  ready: releases.length,
  reading: 0,
  unread: 0,
  ahead: 0,
  buyersLeft: 0,
  waitingForBudget: false,
});

beforeEach(async () => {
  db = new CraterDb(`test-${crypto.randomUUID()}`);
  await db.open();
  reads = [];
  forgotten = [];
  armed = [];
  buyersLeft = 0;
  h = stackHandlers(db, {
    context: async () => ({
      meFanId: ME,
      followingBoost: false,
      ignoreCompilations: false,
      latelyHalfLifeMonths: 3,
      inCart: new Set(),
      now: NOW,
      readStatus: async (_, releases) => status(releases),
    }),
    readStack: async (stackId, releases) => {
      reads.push([stackId, releases.map((r) => r.itemKey)]);
    },
    readStatus: async (_, releases) => ({ ...status(releases), reading: buyersLeft }),
    readStatuses: async (stacks) => stacks.map(({ releases }) => status(releases)),
    forgetStacks: async (stackIds) => {
      forgotten.push(...stackIds);
    },
    armReadyCallout: async (stackId) => {
      armed.push(stackId);
    },
    now: () => NOW,
  });
});

afterEach(async () => {
  await db.delete();
});

function item(itemKey: ItemKey, artist = 'Artist'): CollectionItem {
  return {
    itemKey,
    albumKey: null,
    title: `Title ${itemKey}`,
    artist,
    bandId: Number(itemKey.slice(1)),
    url: `https://x.bandcamp.com/album/${itemKey}`,
    artId: 7,
    purchaseKind: 'album',
    label: null,
    labelId: null,
    genreId: null,
    otherOwners: 3,
    addedAt: null,
    compilation: false,
  };
}

function supporter(fanId: number): Supporter {
  return {
    fanId,
    username: `fan${fanId}`,
    name: `Fan ${fanId}`,
    imageId: null,
    token: `1:1:${fanId}:0:1:0`,
    purchasedAt: null,
    isReviewer: false,
  };
}

async function fans(ids: number[], items: CollectionItem[], quick = false) {
  await upsertCollectionItems(db, items);
  for (const fanId of ids) {
    await upsertSupporterFans(db, [supporter(fanId)], 0);
    await putOwnership(db, fanId, items, 'collection');
    if (quick) await markQuickRead(db, fanId, items.length, 0);
    else await finishFanScan(db, fanId, 'done', items.length, 0);
  }
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

/**
 * Stack a1 + a2. Fans 10–19 own both and a3; 10–14 also own a4 (only via a1's crowd). Fans
 * 30–59 own only a5, a staple-free background so lift can show.
 */
async function seed() {
  await fans(range(10, 14), [item('a1'), item('a2'), item('a3'), item('a4')]);
  await fans(range(15, 19), [item('a1'), item('a2'), item('a3')]);
  await fans(range(30, 59), [item('a5')]);
  await saveReleaseSupporters(db, 'a1', range(10, 19), 0);
  await saveReleaseSupporters(db, 'a2', range(10, 19), 0);
  await putOwnership(db, ME, [item('a1')], 'collection');
}

describe('stack handlers', () => {
  it('creates, renames, lists, mutes, sets the mode and deletes', async () => {
    await upsertCollectionItems(db, [item('a1', 'Basic Channel')]);
    const made = await h.createStack({ itemKeys: ['a1', 'a2'] }, sender);
    expect(made).toMatchObject({ kind: 'own', name: 'Basic Channel', releases: 2, stale: false });
    // The picker's read status comes with each summary.
    expect(made.status).toMatchObject({ ready: 1, reading: 0 });
    expect(await h.renameStack({ stackId: made.id, name: 'Dub' }, sender)).toBe(true);
    expect(await h.addStackItem({ stackId: made.id, itemKey: 'a3' }, sender)).toBe(true);
    expect(await h.removeStackItem({ stackId: made.id, itemKey: 'a1' }, sender)).toBe(true);
    expect(await h.setStackMode({ stackId: made.id, mode: 'lately' }, sender)).toBe(true);
    expect(await h.setStackMuted({ stackId: made.id, matchKey: 'a9', muted: true }, sender)).toBe(
      true,
    );
    expect(await h.markStackOpened({ stackId: made.id }, sender)).toBe(true);
    expect(await h.listStacks({}, sender)).toMatchObject([
      { id: made.id, name: 'Dub', releases: 2, mode: 'lately' },
    ]);
    expect(await h.deleteStack({ stackId: made.id }, sender)).toBeNull();
    expect(forgotten).toEqual([made.id]);
    expect(await h.listStacks({}, sender)).toEqual([]);
    expect(await h.renameStack({ stackId: made.id, name: 'x' }, sender)).toBe(false);
    expect(await h.getStackPicks({ stackId: made.id, hideHeard: false }, sender)).toBeNull();
  });

  it("opens a tag's stack with the tag's name and releases, and reads them", async () => {
    await upsertCollectionItems(db, [item('a1'), item('a2')]);
    const tag = await createTag(db, 'Warehouse');
    if (!tag.ok) throw new Error(tag.reason);
    await db.itemTags.bulkPut([
      { itemKey: 'a1', tagIds: [tag.tag.id] },
      { itemKey: 'a2', tagIds: [tag.tag.id] },
    ]);
    const stack = await h.openTagStack({ tagId: tag.tag.id }, sender);
    expect(stack).toMatchObject({ kind: 'tag', name: 'Warehouse', releases: 2 });
    expect(await h.openTagStack({ tagId: 999 }, sender)).toBeNull();
    if (!stack) return;
    expect(await h.readStack({ stackId: stack.id }, sender)).toMatchObject({ ready: 2 });
    expect(reads).toEqual([[stack.id, ['a1', 'a2']]]);
    // Nothing left to wait for, so no callout to arm; a read with buyers queued arms one.
    expect(armed).toEqual([]);
    buyersLeft = 1;
    await h.readStack({ stackId: stack.id }, sender);
    expect(armed).toEqual([stack.id]);
    expect(await h.readStack({ stackId: 999 }, sender)).toBeNull();
  });

  it('scores picks via N of M with distinct buyers, leaving out the stack and what you own', async () => {
    await seed();
    const made = await h.createStack({ itemKeys: ['a1', 'a2'], name: 'S' }, sender);
    const result = await h.getStackPicks({ stackId: made.id, hideHeard: false }, sender);
    expect(result).toMatchObject({
      stackId: made.id,
      kind: 'own',
      mode: 'common-ground',
      counted: 2,
    });
    expect(result?.rows.map((r) => [r.matchKey, r.agreeing, r.buyers, r.viaCovers.length])).toEqual(
      [
        ['a3', 2, 10, 2],
        ['a4', 2, 5, 2],
      ],
    );
    expect(result?.releases.map((r) => [r.itemKey, r.read, r.skipped])).toEqual([
      ['a1', 'ready', false],
      ['a2', 'ready', false],
    ]);
    expect(result?.lately).toBeNull();

    // Hide heard leaves a heard pick out; with it off the pick stays, marked.
    await db.heard.put({ matchKey: 'a3', heardAt: NOW, source: 'manual' });
    const unheard = await h.getStackPicks({ stackId: made.id, hideHeard: true }, sender);
    expect(unheard?.rows.map((r) => r.matchKey)).toEqual(['a4']);
    const marked = await h.getStackPicks({ stackId: made.id, hideHeard: false }, sender);
    expect(marked?.rows.map((r) => [r.matchKey, r.heard])).toEqual([
      ['a3', true],
      ['a4', false],
    ]);

    await h.setStackMuted({ stackId: made.id, matchKey: 'a4', muted: true }, sender);
    const muted = await h.getStackPicks({ stackId: made.id, hideHeard: false }, sender);
    expect(muted?.rows.map((r) => r.matchKey)).toEqual(['a3']);
    // Two picks are fewer than THIN_AGREEMENTS, so both releases count little.
    expect(muted?.releases.every((r) => r.thin)).toBe(true);
    expect(muted?.everythingFiltered).toBe(false);
    expect(muted?.releases.some((r) => r.noBuyers)).toBe(false);

    // With every pick muted there are no rows, but there would be: everything is filtered.
    await h.setStackMuted({ stackId: made.id, matchKey: 'a3', muted: true }, sender);
    const none = await h.getStackPicks({ stackId: made.id, hideHeard: false }, sender);
    expect(none?.rows).toEqual([]);
    expect(none?.everythingFiltered).toBe(true);
  });

  it('Lately counts buyers from their read status and purchase of the stack release', async () => {
    await seed();
    // Bought lately: a full read reaches the year, and so does a quick read anchored lately.
    await db.fanMatches.toCollection().modify((row) => {
      row.matchTimes = row.matchTimes.map(() => NOW - 10 * DAY);
    });
    await fans([20, 21], [item('a1'), item('a3')], true);
    const made = await h.createStack({ itemKeys: ['a1', 'a2'], name: 'S' }, sender);
    await h.setStackMode({ stackId: made.id, mode: 'lately' }, sender);
    const result = await h.getStackPicks({ stackId: made.id, hideHeard: false }, sender);
    expect(result?.mode).toBe('lately');
    // Fans 20–21's times are unknown, so their quick read counts as from the top.
    expect(result?.lately).toEqual({ countingBuyers: 12, totalBuyers: 12 });
    expect(result?.rows[0]).toMatchObject({ matchKey: 'a3', agreeing: 2 });
  });
});
