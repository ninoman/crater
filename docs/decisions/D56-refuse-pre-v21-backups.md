# D56. Refuse backups made before schema v21; drop the old ownership table

Decided 2026-12-08 by the maintainer, in the coordinator session, after the database review (`review-tables-architecture.md`, finding #5). Roadmap: *Database: one schema bump that drops unused indexes and the pre-v21 ownership path (D56).*

## What the maintainer said

Shown the review's findings, where #5 needs a product call: refuse importing backups made before schema v21 so the legacy `ownership` table and its migration code can go:

> "I want to implement table review points except #4"

## The rule

- **`OLDEST_RESTORABLE_VERSION` rises to 21.** Importing an older backup is refused with a clear message (it changes D10/D19's restorable range).
- A new schema version drops `ownership` and `ownershipMigration`, and the dual read/write path, `ownershipMigration`, `rebuildFanMatchLists`, `startOwnershipMigration` and the v7/v21 steps of `migrateRows` are deleted.
- Not done (finding #4, maintainer excluded it): backups keep carrying the derived match tables.

## Built

2026-12-08, schema v26, together with the review's index drops (#2, #6). Two edges the rule left open:
- An install that never finished v21's move would lose its unmoved rows with the table. The v26 upgrade then clears the packed and derived tables (`fanOwnership`, `matchOwnership`, `fanMatches`, `matchOwners`, both crate mate boards) so they aren't left out of step; rescans refill them.
- A v21–v25 backup made mid-move (rows in `ownershipMigration`) is refused, since its unmoved rows would be skipped.
