# D55. Forget items nobody owns any more

Decided 2026-12-08 by the maintainer, in the coordinator session, after the database review (`review-tables-architecture.md`, finding #1). Roadmap: *Database: delete orphaned items after the daily forget (D55).*

## What the maintainer said

Shown the review's findings, where #1 says the daily forget (D09) never deletes `items` rows that only forgotten fans owned, and that acting on it reverses D09's "items stay" line:

> "I want to implement table review points except #4"

## The rule

- **Reverses D09's line that `items` are kept.** After `forgetFansNotSeenSince`, the maintenance pass deletes, in batches, items no fan in the database owns any more (no `matchOwners` row for their matchKey) and that nothing of yours points at: your own collection, wishlist and purchases, `itemTags`, stack items, heard and hides, `wishlistMarks`, `listActions`.
- `bands` stay (tiny).
- Measure the orphan count on a real backup (`pnpm storage:estimate`) before and after.
