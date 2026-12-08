# D27. Ownership packed one record per fan


Decided and built 2026-11-05. Code: `src/db/packedOwnership.ts` (pure), `src/db/repo/ownershipStore.ts` (every ownership read and write), `src/db/repo/ownershipMigration.ts` (the move), `src/background/ownershipMigration.ts` (running it), schema v21.

## Why

A real backup from 2026-11-04 (schema v20) was 1.59 GB of JSON and 413 MB gzipped. `ownership` alone held 9.48M rows, 847 MB of the JSON. Counted the way `pnpm storage:estimate` counts (V8 values, Chrome's key encoding, one entry per index, before LevelDB's compression), those rows cost **1.93 GB**: 752 MB of values and 1.18 GB of primary keys and `matchKey` index entries, because each row carried its own `[fanId+itemKey]` key three times over. Only 12.6k of the 78k fans in that backup were scanned, at 576 items each on average, so the table was on course for several times that size.

§19 change 1 (scanned fans' purchases only in `fanMatches`) was rejected because it was one-way: `fanMatches` holds distinct matchKeys only, so rows couldn't be rebuilt from it. This layout keeps every row, so it is not.

## Layout

- **`fanOwnership: 'fanId'`.** One record per fan: aligned `Float64Array`s of item keys and matchKeys (`keyToNumber`) and dates (ms, NaN when unknown), in itemKey order, the order rows always came in. `wishlistIds` lists the wishlist rows, and is left out when there are none. It's the source of truth.
- **`matchOwnership: 'matchId'`.** Per matchKey, the fans who have it in their collection and through which item, in `[fanId+itemKey]` order: what the `matchKey` index answered. Derived from `fanOwnership` in the same transaction, so it never drifts, like `fanMatches` (§6). Wishlists aren't in it; nothing read them through the index.
- **`fanMatches` and `matchOwners` are unchanged,** so scoring reads exactly what it read before.
- **One module knows the layout.** `repo/ownershipStore.ts` has the reads (`fanRows`, `fanRowsFor`, `matchRows`) and one write, `editFans`: it hands each fan's rows to an edit as a map, stores what changed, and moves their entries in the matchKey lists. Every writer in `repo/ownership.ts` and the forgetting of fans is an edit. Transactions take `ownershipTables(db)`.
- **Measured on the same backup:** `fanOwnership` 234 MB plus `matchOwnership` 216 MB, **450 MB against 1.93 GB**, counted the same way. On-disk sizes after Snappy haven't been measured in Chrome yet. Float64 everywhere keeps every key exact: ids fit in 32 bits today, but the largest seen (4,294,965,647) sits just under the limit, so `Uint32Array` would save another ~40% only by betting on Bandcamp's id range.

## Migration (schema v21)

- **The upgrade only creates the tables** and, when `ownership` has rows, stores `{ phase: 'copy', after: -1 }` in `ownershipMigration` (`startOwnershipMigration`, also run by `migrateRows` for older backups). Rewriting 10⁷ rows inside the upgrade would hold every other database use for minutes (§19).
- **Copy.** `migrateOwnershipStep` copies 20,000 rows' worth of whole fans per transaction, in fanId order, and saves `after`, the last fan copied, in the same transaction. A chunk that would end partway through a fan stops before them, unless they're the only fan in it. It diffs against anything already packed, so a fan copied twice isn't counted twice.
- **Nothing pauses while it runs.** Reads use `ownership` until the copy is done. Writes go to `ownership`, and also to the packed tables for fans up to `after`, so copied fans stay in step and the copy picks up the rest when it gets there. That replaced the earlier idea of pausing the scanner: it's simpler, and scans don't wait for minutes.
- **Clear.** Once every fan is copied the phase becomes `clear` in the same transaction as the last chunk, and reads switch to the packed tables. The old rows are then deleted 20,000 per transaction in key order, from a saved key so deleted entries aren't scanned again. Then the state record goes.
- **The worker runs it** (`kickOwnershipMigration`) on every wake-up, after an interrupted import is put right, with `keepAliveWhile`. A killed worker leaves it at the last saved chunk. A backup import stops it first (it replaces the tables it reads) and starts it again after, so an imported older backup is migrated the same way.
- **The eval** runs the same copy, then empties `ownership` in one `clear()`, since fake-indexeddb can't delete row by row at this size.

## Proving results stay identical

- **Golden outputs (§19) match before, during and after the move**, from both the Dexie upgrade and an imported v11 backup, migrated 7 rows per chunk so chunks end partway through fans, and checked every 25 chunks. A gzipped round trip of a packed database matches too.
- **Writes during the copy** (collection pages, supporter lists, wishlist marks, removals and forgetting fans, on fans already copied, not yet copied and new) end in exactly the tables the same writes give on a database that started packed (`ownershipMigration.test.ts`).
- **Perf** (`pnpm perf`, medians, same seeds, fake-indexeddb):

  | Check | Before | After |
  | --- | --- | --- |
  | Also bought re-score | 67 ms | 68 ms |
  | Deep cuts | 140 ms | 140 ms |
  | For you, All | 115 ms | 112 ms |
  | Crate mates recompute | 462 ms | 486 ms |
  | Collection page, 100 items (new) | 7 ms | 11 ms |
  | Supporter page, 100 fans (new) | 94 ms | 43 ms |

  A collection page now also rewrites the matchKey lists of the releases it adds. A supporter page reads one record per fan instead of all their rows. Both are milliseconds against the hundreds a request takes.
- **Large collections (2026-12-08, database review #3).** Every page rewrites the fan's whole record, so a page costs more the more the fan already has. `pnpm perf` scans one fan to 15,000 items: pages 1–10 take 9–11 ms, pages 141–150 about 18 ms, the whole 150 pages about 2 s, and the record ends at 352 KiB. Milliseconds against a request, so `maxCollectionSize` stays at 20,000 and the record stays whole. LevelDB still keeps the overwritten copies until it compacts (below).
- **Run on the real database (2026-11-06, Arc).** The move finished on its own: `ownership` empty, 78,590 fans in `fanOwnership`, state record gone. How long it took wasn't caught, since it was done before anyone watched.

## Disk space comes back days later

The profile folder **grew** from 2.47 to 3.07 GB after the move, and a browser restart didn't change it. Deleting a row in LevelDB only writes a tombstone; the old value stays on disk until a compaction merges the two. Chromium's routine compactions mostly worked on other key ranges, writing back as many bytes as they read. Chromium's IndexedDB code (`backing_store.cc`, `indexed_db_leveldb_operations.cc`) explains it:

- **A full `CompactRange` runs only as a pre-close task**, when the last connection closes (for us, when the idle worker shuts down), at most once per origin every 1–3 days (random), and never in the first 5–60 minutes after the browser starts.
- **Dropping the table instead wouldn't help:** `deleteObjectStore` and `clear()` delete without compacting. Only `deleteDatabase` compacts.

So after updating, a user's storage grows by the size of the new tables (about 0.6–1 GB on this database) and drops below where it started within about 3 days. There's no API to force it, so nothing in the code tries to.
