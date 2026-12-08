import { type ItemKey, keyToNumber } from '../../bandcamp';
import type { CraterDb } from '../schema';
import { getMe } from './me';
import { fanRows } from './ownershipStore';

/** Item keys checked per transaction, so the sweep never holds one huge transaction. */
const ORPHAN_BATCH = 5000;

/** Every item key and matchKey something of yours, or a supporter list we read, points at. */
async function referencedKeys(db: CraterDb): Promise<Set<ItemKey>> {
  const me = await getMe(db);
  const [mine, tagged, stacks, heard, heardTracks, hides, purchases, marks, actions, supporters] =
    await Promise.all([
      me ? fanRows(db, me.fanId) : [],
      db.itemTags.toCollection().primaryKeys(),
      db.stacks.toArray(),
      db.heard.toCollection().primaryKeys(),
      db.heardTracks.toCollection().primaryKeys(),
      db.hides.toArray(),
      db.purchases.toArray(),
      db.wishlistMarks.toArray(),
      db.listActions.toArray(),
      db.releaseSupporters.toCollection().primaryKeys(),
    ]);
  return new Set<ItemKey>([
    ...mine.flatMap((row) => [row.itemKey, row.matchKey]),
    ...tagged,
    ...stacks.flatMap((stack) =>
      stack.kind === 'own' ? [...stack.items, ...stack.muted] : stack.muted,
    ),
    ...heard,
    ...heardTracks,
    ...hides.flatMap((hide) => (hide.kind === 'release' ? [hide.key] : [])),
    ...purchases.flatMap((purchase) => (purchase.itemKey ? [purchase.itemKey] : [])),
    ...marks.map((mark) => mark.itemKey),
    ...actions.map((action) => action.itemKey),
    ...supporters,
  ]);
}

/**
 * Deletes items no fan's collection holds any more (no `matchOwners` row for their matchKey)
 * and nothing of yours points at (decisions §55). Returns how many went.
 *
 * shortcut: a scan stores a page's items a moment before its ownership rows, so a sweep landing
 * in between can drop a just-seen item; the fan's next read stores it again, and readers skip
 * missing items. Make the two writes one transaction if that ever shows.
 */
export async function forgetOrphanedItems(db: CraterDb): Promise<number> {
  const keep = await referencedKeys(db);
  let after: ItemKey | undefined;
  let forgotten = 0;
  for (;;) {
    const keys = await db.transaction('rw', [db.items, db.matchOwners], async () => {
      const page = await (after === undefined
        ? db.items.toCollection()
        : db.items.where(':id').above(after)
      )
        .limit(ORPHAN_BATCH)
        .primaryKeys();
      // Albums are their own matchKey; only tracks need their record read for the album.
      const loose = page.filter((key) => !keep.has(key));
      const tracks = loose.filter((key) => key.startsWith('t'));
      const trackRows = await db.items.bulkGet(tracks);
      const albumOf = new Map(tracks.map((key, i) => [key, trackRows[i]?.albumKey ?? key]));
      const candidates = loose
        .map((key) => ({ key, matchKey: albumOf.get(key) ?? key }))
        .filter(({ matchKey }) => !keep.has(matchKey));
      const owners = await db.matchOwners.bulkGet(
        candidates.map(({ matchKey }) => keyToNumber(matchKey)),
      );
      const gone = candidates.flatMap(({ key }, i) => (owners[i] ? [] : [key]));
      await db.items.bulkDelete(gone);
      forgotten += gone.length;
      return page;
    });
    if (keys.length < ORPHAN_BATCH) return forgotten;
    after = keys[keys.length - 1];
  }
}
