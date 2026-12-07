# D19. Slimmer database, gzipped backups


Decided and built 2026-10-22. Code: `src/db/storage.ts` (row shapes, pure), `src/db/gzip.ts`, `slimToV12` in `src/db/schema.ts`, `src/db/repo/items.ts` and `fanRows.ts`, `tests/golden/`.

## Measured

A real backup from 2026-10-22 (schema v7, 2,144 fans, 1,270 of your own rows) was **377 MB** of JSON and **87 MB** gzipped (`gzip -6`). The live database it came from is a **446 MB** LevelDB folder in the browser profile, but that can't be split by table: by then it was on v11, still scanning, and held overwritten values LevelDB hadn't compacted yet. To compare layouts, the backup was loaded into a fresh headless Chrome 155, one origin per table, and each LevelDB folder measured after writing. LevelDB compresses values with Snappy and shares key prefixes, so disk and JSON sizes don't move together:

| Table | Rows | JSON | Disk now | Disk after |
| --- | --- | --- | --- | --- |
| `items` | 543k | 180 MB | 188 MB | 126 MB |
| `ownership` | 1.3M | 144 MB | 273 MB | 173 MB |
| `fanMatches` | 2,144 | 40 MB | 21 MB | unchanged |
| `matchOwners` | 286k | 9 MB | 12 MB | unchanged |
| **Total** | | **377 MB** | **~494 MB** | **~332 MB** |

- **Index entries cost more than values.** `ownership` is 144 MB of JSON but 273 MB on disk: each row is stored once as a record and three more times as `fanId`, `itemKey` and `matchKey` index entries, each carrying the `[fanId+itemKey]` key. The `url` index alone is 48 MB of `items`, because IndexedDB stores string keys as UTF-16.
- **Who reads what.**
  - **`ownership.itemKey` index:** nothing reads it.
  - **`ownership.fanId` index:** every lookup by it can be a range over the primary key, which starts with `fanId`.
  - **`ownership.matchKey` index:** Also bought and "crate mates who own this" read it, and they use only `fanId` and `source`.
  - **Fields of every item, owned by anyone:** `bandId`, `labelId` and `albumKey`. They feed label catalogs (crate mates' label-cluster flag), same-seller fallback picks, pass 0 and the follow boost.
  - **Display fields:** any candidate's record, through `getDisplayItems`. When an album has no record of its own, the record shown is a track.
  - **`url`:** page badges, to turn a link into `itemKey`/`albumKey`.
  - **Written, never read:** `tags` and `fetchedAt`.

## Changes

Each change lists what it saves, in JSON and on disk.

**1. Scanned fans' purchases only in `fanMatches`: rejected.** It would save 253 MB on disk (`ownership` plus a new inverse table, 20 MB). It was rejected because it's one-way. `fanMatches` would become the only copy of other fans' purchases, so a bug in the merge code couldn't be repaired by recomputing from rows, only by re-scanning those fans. Per-item purchase times of other fans would also be lost. We keep the rows and slim them instead (change 4).

**2. Minimal `items` records for tracks: rejected.**
- 389k of 543k items are tracks, and every track's `albumKey`, `bandId` and `labelId` are read (see above).
- 144k tracks are their album's only record, so they stand in for it on display (§6).
- A track link on a page needs its record to fold into the album (§15).
- Only the display fields of tracks whose album has its own record could go: 17.7 MB of JSON, about 10 MB on disk. Keeping results identical would need three special rules: strip those fields when the album's record arrives, but never for your own items (wishlist rows show the track) or for a track page you opened (its fallback picks compare the artist).

**3. URLs split: accepted. Saves 21 MB of JSON and, with the dropped index, 48 MB on disk.**
- `items.url` becomes `slug`: the path segment after `/album/` or `/track/`. The kind comes from the item key.
- **New table `bands: 'bandId, *hosts'`.**
  - The first host seen for a band is its default.
  - A subdomain is stored without `.bandcamp.com`. A custom domain has dots, so it's stored whole.
  - An item whose host differs (2 bands, 5 items in the backup) keeps its own `host`, which is also added to the band's `hosts`.
  - A URL that doesn't round-trip as `https://<host>/<album|track>/<slug>` is stored verbatim in `url`. The backup has none.
- **The `url` index is dropped, with no replacement.** Page badges find a link's host in `*hosts`, read those bands' items by the existing `bandId` index, and keep items whose rebuilt URL matches exactly. Every stored URL's host is in its band's `hosts`, so this finds exactly what the `url` index found. A `slug` index would still have cost ~31 MB on disk, and badge lookups are one batch per page.
- Repos rebuild `url` when they read, so `ItemRecord` keeps its shape for every caller. Only `db/` knows about slugs.

**4. Defaults omitted and unused indexes dropped: accepted.**
- **`items`: saves 55 MB of JSON and 15 MB on disk.**
  - Fields left out when they hold their default: `albumKey`, `label`, `labelId`, `artId` and `supporterCount` when null, `compilation` when false, `tags` when empty. Empty tags were the 20 MB of `$types` in the JSON.
  - `fetchedAt` is no longer stored, since nothing reads it.
  - Reads restore the defaults.
- **`ownership`: saves 28 MB of JSON and 100 MB on disk** (the `source` part only for rows written from v12 on).
  - Indexes become `[fanId+itemKey], matchKey`. Reads by fan become a range over the primary key.
  - `source` is left out when it's `'collection'`, and reads restore it.
  - `matchKey` is kept even when it equals `itemKey`. A row without it would drop out of the `matchKey` index, which Also bought and "crate mates who own this" depend on.

**5. Display fields only where they can be shown: rejected.**
- Items owned by one non-crate-mate fan are 144k records (48 MB of JSON). But crate mates are recomputed after every 15 scans and after each sync, so today's non-crate-mate can be tomorrow's Deep cuts single-crate-mate pick, which would then have nothing to show without a re-fetch.
- Same-seller fallback picks (§6) show any local item from the seller, whoever owns it.

**Also dropped:** label names stored once per label. It saves 2.5 MB of JSON and nothing measurable on disk.

## Gzip backups

- **Export:** `exportDB`, then `CompressionStream('gzip')`, saved as `crater-backup-YYYY-MM-DD.json.gz`. The OPFS import snapshot (§10) is gzipped the same way.
- **Import:** one `readBackup(blob)` decompresses when the first two bytes are `1f 8b`, whatever the file is called; otherwise it reads plain JSON. The popup's import, snapshot restore, `importRecovery` and `pnpm eval` (`loadBackup`) all go through it.
- **File picker:** accepts `.json`, `.gz` and `application/gzip`.

## Migration (schema v12)

- **One step function, `slimToV12`**, used by both the Dexie upgrade and `migrateRows`, so an older backup is written as-is and then migrated, as now. It rewrites every item (slug and defaults) and builds `bands`. Dexie removes the three dropped indexes itself. **Ownership rows aren't rewritten** (changed 2026-10-22, below): old rows keep `source: 'collection'`, which reads accept, and rows written from v12 on leave it out, so that part of the saving arrives as fans are re-scanned.
- **The worker is kept alive while the database opens** (`keepAliveWhile` in `background/keepAlive.ts`), and during backup import and export. Chrome stops an MV3 worker ~30 s after its last extension event or API call, and IndexedDB work doesn't count, so the worker calls `chrome.runtime.getPlatformInfo()` every 20 s until the open finishes. Why: the first real upgrade (446 MB database, 2026-10-22) rewrote items and 1.3M ownership rows in one transaction, took minutes, and was cut off and rolled back on every wake-up, leaving the extension unable to open its database. The data was intact (an aborted upgrade rolls back), and the way back was a backup converted to the v12 shape offline, which imports without migrating. fake-indexeddb has no worker lifetime, so no test could have caught it. `keepAlive.test.ts` now checks the pinging itself.
- **Reads accept both shapes.** A row without `source` is collection. An item with `url` and no `slug` is still read correctly, so the rows written before the migration step runs are never misread.
- **The eval's fast path** (`loadBackup`, v7 and later) can't run `modify` over 10⁵ rows in fake-indexeddb. It runs the same pure per-item transform into an emptied `items` table instead, and leaves ownership rows as they are, which reads accept.
- **Real-world cost:** a one-time rewrite of ~540k items inside the upgrade transaction, with the worker kept alive. If it's killed anyway, the transaction rolls back and the upgrade runs again on the next start.

## Proving results stay identical

- **Golden outputs, recorded before any code changes.** A test builds a small synthetic database through the real write paths: your sync, supporter lists, quick, full and latest reads, release pages, and a forgotten fan. It records every output to a golden file:
  - Also bought: co-owned rows, fallback picks and warm-up.
  - Crate mates who own this, and both crate mate boards.
  - For you: All, Fresh and Deep cuts.
  - Crate mates' latest.
  - Page badges by id and by URL, including a custom domain.
  - The wishlist.
  - Pass-0 ranks.

  It also saves that database as a v11 backup fixture.
- **Three routes must reproduce the golden file exactly:** the same writes on the new code, the v11 fixture upgraded by Dexie, and the v11 fixture imported through `migrateRows`. *Since D56 (2026-12-08) the v11 fixture is replaced by a v25 one, imported; v11 backups and upgrades no longer keep ownership.*
- **Perf:** `pnpm perf` medians, before and after, on the same seeds:

  | Check | Budget | Before | After |
  | --- | --- | --- | --- |
  | Also bought re-score | 200 ms | 59 ms | 61 ms |
  | Deep cuts | 200 ms | 132 ms | 132 ms |
  | For you, All (new check) | 200 ms | 107 ms | 107 ms |
  | Crate mates recompute, 200 full collections (new check) | 2 s | 513 ms | 482 ms |

  The before figures for the two new checks come from running them on the code before the change.

## As built

- **URLs are rebuilt only where they're shown.** Rebuilding a URL means reading the item's band, and doing that for every scoring chunk made For you and Deep cuts ~50% slower. So there are two kinds of read:
  - Readers that never show a URL get `ItemFields` (an `ItemRecord` without `url`) and touch no bands: crate mates, pass 0, the follow boost, Also bought's release and seller items, and the scoring chunks of For you and Deep cuts (`getShownFields`).
  - `getDisplayItems` reads the bands for the rows actually shown. It picks the same record as `getShownFields`.
- **Single-value index reads use `equals`, not `anyOf`.** fake-indexeddb scans the whole index for `anyOf`, which made the crate mates recompute's label catalogs ten times slower.
- **`ItemRecord` lost `fetchedAt`**, and the item writers lost their `now` argument.
- **Results:** all three routes (fresh writes, Dexie upgrade, backup import) and a gzipped export and import reproduce the golden outputs exactly. The real backup in the v12 shape is 275 MB of JSON and **77.6 MB gzipped**, down from 377 MB. Gzipping the old JSON alone would give 87 MB, so most of the file-size win comes from gzip. The slimming pays off on disk instead: ~494 → ~332 MB in the headless-Chrome measurement above.
