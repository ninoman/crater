# D55. Forget items nobody owns any more

Decided 2026-12-08 by the maintainer, in the coordinator session, after the database review (`review-tables-architecture.md`, finding #1). Roadmap: *Database: delete orphaned items after the daily forget (D55).*

## What the maintainer said

Shown the review's findings, where #1 says the daily forget (D09) never deletes `items` rows that only forgotten fans owned, and that acting on it reverses D09's "items stay" line:

> "I want to implement table review points except #4"

## The rule

- **Reverses D09's line that `items` are kept.** After `forgetFansNotSeenSince`, the maintenance pass deletes, in batches, items no fan in the database owns any more (no `matchOwners` row for their matchKey) and that nothing of yours points at: your own collection, wishlist and purchases, `itemTags`, stack items, heard and hides, `wishlistMarks`, `listActions`.
- `bands` stay (tiny).
- Measure the orphan count on a real backup (`pnpm storage:estimate`) before and after.

## Measured

On the real backup of 2026-12-07 (83,748 fans, schema v25), streamed from the gzipped file: **577,848 of 2,127,437 items (27%) had no `matchOwners` row for their matchKey**, 277,438 of them tracks. Your own references (wishlist, tags, stacks, heard, purchases and the rest) are a few hundred at most, so the first sweep deletes about 577k items. The after count comes with the next backup after a daily pass has run.

## How it runs

- `forgetOrphanedItems` (`src/db/repo/orphanItems.ts`) runs last in the daily maintenance, after the forget and the queued re-reads, under the keep-alive. It runs even on days no fan was forgotten, so the backlog above clears on the first pass.
- It reads every item key once a day, 5,000 per transaction, and loads values only for tracks (an album is its own matchKey). An item stays when its itemKey or matchKey is in `matchOwners`, in your own rows (collection and wishlist), `itemTags`, a stack's items or mutes, `heard`, `heardTracks`, a release hide, `purchases`, `wishlistMarks`, `listActions`, or has a `releaseSupporters` list (releases you opened or the scanner read).
- Known gap: a scan stores a page's items a moment before its ownership rows, in two transactions. A sweep landing between them can drop a just-seen item; the fan's next read stores it again, and readers skip missing items.
