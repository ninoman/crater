# D52. Wrapped shows its ways in at once and waits on its own page

Decided 2026-12-07 by the maintainer, in the coordinator session. Roadmap: *Crater Wrapped: a waiting screen while the first sync reads your purchases*. Reverses D51; keeps D49 and D50.

## What the maintainer said

> "I said that don't need to show the wrapped tab until we have the data, but it's not that good. Actually, let's show that. And when user click on it, we should open the page. But if we don't have the purchase info yet, we need to show some kind of good loading there and some estimates when they should come back, like in 2 minutes, in a minute, or something like that. Please prepare some screens for that."

## The rule

- **The ways in show again without waiting for the sync** (the profile pill and the release-page callout; season and the `?wrapped=1` gate still apply). D51's first-sync gate goes.
- **Clicking opens the Wrapped page.** If your first full sync, including Purchases, hasn't finished, the page shows a waiting screen instead of the story: good loading, with an estimate of when to come back ("in about 2 minutes", "in a minute", …).
- **Screens first:** mock-ups for the maintainer to choose from before anything is built. The details (states, wording, how the estimate is computed, whether the page moves on to the story by itself) are settled with the maintainer in that round.

## The pick (2026-12-07)

Shown four mock-ups (Crate dig, Price sticker, Receipt, Big number), each in five states (reading the collection, purchases with an estimate, ready, slowed down, failed), the maintainer chose **"A · Crate dig"**: today's loading crate keeps digging, with three steps (Collection, Purchases, Story) and the estimate in yellow, then turns into Start.

## Purchases first while the page waits (2026-12-07)

The maintainer, relayed by the coordinator: "Also, when user is on the prompt page, we should increase the priority of purchases sync."

- **While the Wrapped page is open and your first Purchases sync hasn't finished,** the worker reads your purchases first: the Purchases step runs ahead of the sync steps still to come, or at once if no sync is running, and the background scanner yields to it.
- **The D05 pace and budget stay:** priority changes the order, not the speed.
- **The estimate follows the new order.**

## Feedback on the live screen (2026-12-07)

- The maintainer, relayed by the coordinator: "loading animation should be per record, not all 3 together. and we need to combine current 2 loading states, as the screen jumps". The records dig one at a time, and loading and waiting are one screen whose steps and estimate keep their space from the first frame.
- Shown that Bandcamp throttled a live run (HTTP 429) and the whole sync stopped, the maintainer chose **"Back off and keep going"**: your own sync waits and retries like the scanner (1, 2, then 4 minutes, sharing the slower pace), and the screen says Bandcamp asked us to slow down instead of stopping.

## Settled (2026-12-07)

The maintainer said "settled" on 2026-12-07, after rounds on the live screen in the test browser:

- **The crate:** "I like the previous version when they were flipping to the front and then going back better. But generally, you improved it with the sequence", then "It should start when they all are at the front. The flipping to the end should start from the record at the end, not the first one." The records flip forward one at a time (front, middle, back); once all three are forward they flip back in reverse, last first (back, middle, front), on six beats of 0.6 s. Reduced motion holds them still.
- **Stand-in sleeves:** asked why the circle on a sleeve without art sat top right, the maintainer chose "Centre it, like a record label". It is centred, same size and colour, on every stand-in sleeve across Wrapped, saved images included.
- **"Feels stuck":** on a still of the slowed state ("almost there" in red over "Bandcamp asked us to slow down") the maintainer said "feels stuck", then "It showed the progress for the purchases, and the purchases progress end. Then it changed to collection, but now no progress or nothing is shown." So every step shows a count that moves, the estimate counts a back-off's wait, a back-off shows a live countdown, and the estimate stays yellow: red is for a stopped sync only. Accepted as built, 2026-12-07. Opening the story once Purchases is done was offered and not taken.
- **D51's gate is gone:** the pill and the release callout show at once (season and `?wrapped=1` still apply); `wrappedFirstSyncDone` is no longer written or read.

## How it works

- **One screen before Start** (`wrapped/WaitScreen.tsx`): the crate, "Digging through your year…", then rows for the steps (Collection, Purchases, Story, in the order they run), the time left, a meter and a line. Collection stands for wishlist, follows, the collection, hidden items and gifts. The line counts the list being read ("412 of about 1,190 purchases read", "640 of about 1,176 records read", "157 wishlist items read"), with the meter where there's a size to measure against. Every row keeps its height from the first frame, so loading turns into waiting without a jump, and the story's Start follows once your first sync has finished.
- **Wait status** (`getWrappedWait`, `background/wrapped/wait.ts`): the page asks every second. An unfinished first sync with nothing running starts one. Each ask also marks the page as waiting for 5 s, which makes the sync run Purchases at its next step (`purchasesFirst` in `syncMe`).
- **The estimate** (`background/wrapped/waitView.ts`): order history has no total, so purchases ≈ your collection's size, read once from your profile page. Requests left (purchases left ÷ 10, collection items left ÷ batch size, 2 for hidden and gifts, 1 each for wishlist and follows until read) × (mean paced wait × pace factor + 0.5 s), plus any back-off still to wait, said as "about N min", "about a minute" or "almost there"; "a few minutes" before the size is known.
- **Slowed and failed:** a pace factor above 1, or 30 s without anything new, shows "Bandcamp asked us to slow down". Every request of your own sync retries a 429 or 5xx after 1, 2, then 4 minutes, doubling the shared pace (`background/syncRetry.ts`). The sync's activity carries when it asks again (`retryAt`), and the line counts down to it ("trying again in 1:42"), under the count that keeps its place; a back-off doesn't count as stalled. The estimate never turns red; a step that still fails is logged as D53 records. A stopped sync is worded by its cause: "Bandcamp needs a break" (throttled), "Can't reach Bandcamp" (offline) or "The sync stopped" (anything else); none guesses at sign-in.
- **Known limits:** reading purchases before the collection leaves `ownersAtPurchase` empty for buys of the last 7 days on that first sync. The profile-page read for the size is one request outside the sync's pacing.

## Purchases missing after an import (fixed 2026-12-08)

Reported by the maintainer on 0.30.0, after moving to a new browser and importing a backup: "it showed the short loading, but it doesn't include the money I spent … why isn't it trying to sync the purchases?"

- **Cause:** the screen counted the story ready as soon as `me.syncedAt` was set. An import restores `me` from the other browser, sync time included, so the page skipped the wait and started no sync, while the backup could hold no purchases (made before they were kept, or before a Purchases read had finished). Nothing else syncs right after an import: the next sync waits for a profile visit, a startup or a day's staleness.
- **Fix:** `me.purchasesRead` is set when a Purchases read reaches the end. The story is ready only with it (`storyReady`, checked by both the summary builder, which is what sends the page to the wait, and the wait itself); without it the page starts an incremental sync, Purchases first, and waits on the same screen. If that sync ends without reading them, the story plays without money, as before. An import also starts an incremental sync at once. Without the mark, the Purchases step reads the whole history, since stopping at the first known page only holds once a read has finished: existing installs read their purchases in full once after updating.

