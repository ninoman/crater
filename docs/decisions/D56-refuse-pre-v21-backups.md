# D56. Refuse backups made before schema v21; drop the old ownership table

Decided 2026-12-08 by the maintainer, in the coordinator session, after the database review (`review-tables-architecture.md`, finding #5). Roadmap: *Database: one schema bump that drops unused indexes and the pre-v21 ownership path (D56).*

## What the maintainer said

Shown the review's findings, where #5 needs a product call: refuse importing backups made before schema v21 so the legacy `ownership` table and its migration code can go:

> "I want to implement table review points except #4"

## The rule

- **`OLDEST_RESTORABLE_VERSION` rises to 21.** Importing an older backup is refused with a clear message (it changes D10/D19's restorable range).
- A new schema version drops `ownership` and `ownershipMigration`, and the dual read/write path, `ownershipMigration`, `rebuildFanMatchLists`, `startOwnershipMigration` and the v7/v21 steps of `migrateRows` are deleted.
- Not done (finding #4, maintainer excluded it): backups keep carrying the derived match tables.
