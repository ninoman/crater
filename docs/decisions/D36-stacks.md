# D36. Stacks


Decided 2026-11-28, built 2026-11-28. Roadmap: *Stacks*. The [Stacks doc](https://claude.ai/artifact/SQ2SuhM3SZSi5YZApkxaRx) has the mockups, the user flow and every state.

## What it is

- **A stack is a set of releases you pick.** Crater shows what their buyers have in common, ranked by how many of the releases agree. It is Also bought for a mood, a scene or a set.
- **One home: a Stack tab in the sidebar**, next to Also bought and Crate mates who own this. No For you sub-tab, no stack page, no list page.
- **The sidebar also shows on your own profile**, with the Stack tab only, collapsed by default and with its own open state. `sidebarOpen` covers every release page, so sharing it would collapse those too. Open, it overlays the right edge of the grid; Bandcamp's grid layout is left alone.
- **One active stack at a time**, held across pages in `chrome.storage.local`, picked from a select: your stacks (newest first, with ready / 11 buyers left / waiting for budget / queued behind 2), then tag stacks.

## Saved stacks and tag stacks: one table

- `stacks` (`++id, &tagId, updatedAt`): `{ id, mode, muted, openedAt, updatedAt }` and either `{ kind: 'own', name, items }` or `{ kind: 'tag', tagId }`.
- **Own stacks** save themselves once a 2nd release is added. Name: the first release's artist, editable. Unopened for 30 days, they sink in the picker.
- **Every tag is a stack, linked, not copied.** The row stores only mode, mutes and `openedAt`; releases and name come from the tag, so it grows with it. The row is made on first open, and deleted with its tag. A tag import matches tags by name, so rows whose `tagId` is gone are dropped after one. With tags off (§31) the tag group is hidden, and so are the bulk bar and tag filter entries, since the collection and wishlist go back to Bandcamp's own tabs.
- In the full backup as a new table in `TABLES_ADDED`; older backups have none. Tag files don't carry stacks.

## Ranking

- **Each release is scored as Also bought scores it** (§6, §12, §17): whose buys count, Wilson share, lift, damped omnivores, crate mate boost, keeping the top ~200 instead of 30.
- **A release agrees with a pick** when the pick passes `isConfident` there (at least 2 co-owners, cautious lift ≥ 2), so staples don't agree everywhere.
- **Common ground sorts by agreements, then by average strength**, each release's scores divided by its own top score so a 5,000-buyer release and a 30-buyer one have an equal say. Why not average × agreeing/M, the first draft: with Wilson shares a pick 2 of 3 releases point to beat one all 3 point to (worked example in the doc). Sorting by agreement makes the row's "via 3 of 5" exactly what the order means.
- **Over 10 releases**, a pick needs a quarter of the releases to agree, and sorts by that share ("via 14 of your warehouse releases").
- Releases with no listed buyers are left out of M. "K buyers" on a row counts distinct fans, so one crowd that bought everything doesn't look like broad agreement.
- **Lately** ranks the buyers' purchases of the last year, faded as Fresh does (§11, `scoring/fresh.ts`), from `fanMatches.matchTimes`. It counts only buyers whose read reaches that year: full reads, and quick reads anchored within it. A quick read covers 100 items before purchase + 90 days (§12), so older buyers have no recent buys in it; reading their newest items instead was considered and not chosen. With few buyers counting, the switch stays on and its state says "from 6 of 312 buyers". *Anything goes* was dropped.
- **Left out:** the stack's own releases, what you own, hid or have in your cart; wishlisted by default, with *Include wishlisted* on the empty state. Muted picks only in their stack.
- **Tracks** count their album's buyers, as the sidebar's switch does by default. No per-stack switch.

## Reading

- **Per unread release:** the buyer list in full (1–6 requests), then the top 100 ranked buyers at BACKGROUND, quick reads only, with no full-scan follow-up. About 200 requests, 5 minutes.
- **Per stack, up to 5 unread releases a run**; more wait behind *Read these*. **At most 3 stacks read at once**; others show "Queued behind N stacks". Tag stacks read nothing until *Read these*.
- **Not tied to a tab:** stack jobs aren't dropped when a tab closes (§5), so a stack keeps reading after you leave. The page you're on stays at FOREGROUND, ahead of them.
- Uncapped, 25 unread releases at 500 buyers with full scans would be ~275,000 requests, about 9 days of budget. Capped, 3 stacks reading is ~3,000 requests, about 10% of a day.
- The numbers (5, 100, 3, 30 days) are reasoned, not measured. Revisit after the offline check.
- **As built** (2026-11-28, `scanner/stacks.ts`, `readStack` in `scanner/index.ts`): stack jobs carry the stack's id (`stack`, not indexed). A stack's release list queues no fans until it's all in; then its top 100 by pass 0 are queued, and their scans end at the quick read. Waiting stacks are kept in `chrome.storage.local` (`stackLine`). A release with a list read in the last 7 days counts as ready; a release already queued for other reasons counts as reading and isn't marked. A stack release you open keeps its mark: it runs at FOREGROUND but is still read the stack's way.
- **Fixes after review** (2026-11-30):
  - *Read once.* A quick read sets no `collectionFetchedAt`, so a stack skips buyers with status `quick`; otherwise every *Read these* or added release read the same 100 buyers again. Quick reads don't expire for stacks yet.
  - *Taking over a waiting fan.* A fan job already waiting below BACKGROUND (say a seed fan at SEED_FANS) is tagged with the stack and remembers its old priority (`resumeAt`). After the quick read its full scan goes back there and leaves the stack, so the stack gets its quick read early without the full scan holding anything up. A started scan isn't taken over.
  - *Deleting* a stack or its tag drops its queued reads (a taken-over fan goes back to `resumeAt`) and its place in the line, so the next stack starts.
  - *Shared releases.* "Buyers left" and *reading* count every stack's buyer jobs for a release, and a finished stack job re-scores every stack holding that release.
  - The line is edited one change at a time, so a *Read these* and a finished job can't drop each other's edit. `listStacks` reads the queue and the line once for all stacks, and makes missing tag stacks in one transaction.

## Ready and refine

- **Ready signal:** a comeback-style callout on the collapsed sidebar (§30), "Late night dub is ready · 24 picks". A browser notification is later.
- **Refine loop:** every release row's menu gets *Add to stack* and *Not for this stack*. Muting hides a pick in that stack only; Hide still hides it everywhere.
- **Custom domains** work like any release: the scanner reads them through `tralbum_details` and `tralbumcollectors` (§5). That needs the selling account, as the heart does (§28), so *Add to stack* is disabled only when no seller is known (no stored `bandId` for the item, its album or its track), with "Open the release on Bandcamp to add it" in a tooltip.

## First, an offline check

Before any UI: in `tests/eval/`, hold out one release of each tag with 4 or more, stack the rest, and compare recall@30 against the best single Also bought and against For you. Build the rest only if stacks win.

*Built 2026-11-28:* `scoring/stackPicks.ts` (`commonGround`, `lately`), `scoreAlsoBought` in `background/recommend/alsoBought.ts` (Also bought's scoring with a limit), and `pnpm eval:stacks [<backup>] [--tags <tags.json>]` (`tests/eval/stacksPipeline.ts`). One held-out release per tag, picked with a fixed seed. Your own lists are dropped from the buyer index first, so they can't leak the answer. "Best single" is the best of the stack's releases, picked after the fact, so it's an upper bound no user gets.

- **Both full backups so far (2026-10-29, 2026-11-05) have no tags**, so the real check is still to run. As a stand-in, the 2026-11-05 backup with each seller account (label, else band) on 4 or more of your releases treated as a tag: 14 groups, mean stack 4.1 releases. Recall@30: Common ground **0.57**, best single 0.57, mean single 0.28, For you 0.14, Lately 0.07. Common ground matches the best single release without knowing which one it is, and does twice as well as a typical one. Sellers favour single Also bought (one label's buyers overlap), so tags should do no worse.
- **The synthetic backup has no structure** (random fans, lift ≈ 1), so nothing passes `isConfident` and Common ground is empty there. It only checks the wiring.
- **Lately reach** (2026-11-28): the worker and the eval both use `readReachesYear`, anchored on the buyer's purchase of that stack release (`getStackBuyers` in `db/repo/stackBuyers.ts`); unknown purchase times count as read from the top, as the scanner reads them.

*Worker built 2026-11-28* (`background/recommend/stackPicks.ts`, `stackHandlers.ts`, `stacks.ts`): messages `getStackPicks`, `listStacks`, `createStack`, `addStackItem`, `removeStackItem`, `renameStack`, `deleteStack`, `setStackMuted`, `setStackMode`, `markStackOpened`, `openTagStack`, `readStack`; event `stackPicks`, pushed to release pages and your profile when a stack job finishes, at most once per stack per 20 s. Rows show 30 picks. A tag stack over 25 releases scores only releases whose list is ready. A read release agreeing with fewer than 3 picks is marked thin ("counts little"). *Include wishlisted* isn't built yet: wishlisted picks are always left out.

*UI built 2026-11-28* (`content/stack/`, hooks `useStacks`, `useStack`, `useStackReady`, `stacksContext`). Where it differs from the design or needed the worker:

- **Worker additions:** `StackSummary.status` (the picker's ready / N buyers left / waiting for budget / queued behind N, from the scanner's read status), `StackReleaseView.noBuyers` (read, no listed buyers) and `StackPicksResult.everythingFiltered` (no rows, but the scorer finds some with nothing left out), so the tab can tell "nothing in common" from "everything filtered".
- **Reading starts from the UI:** adding a release to an own stack, or creating one, sends `readStack` right after. Tag stacks read only on *Read these*.
- **New stack in menus** (row sub-menu and the bulk bar's *Add to stack*) comes last as *+ New stack…*, below a divider and muted, so it reads as an action rather than a stack named "New stack". `MenuItem.create` draws it.
- **Active stack** is `activeStack` in `chrome.storage.local`, the profile sidebar's open state `profileSidebarOpen`, both followed through `storage.onChanged` (`useSharedValue`) so the profile's bulk bar (another shadow root) can open the sidebar. With a tag stack active, *Add to stack* starts a new own stack: tag stacks grow with their tag.
- **Picker:** a native select with *Your stacks* and *From tags* groups, then *New stack* (on a release page it starts a stack of that release; on the profile it clears the active stack) and a ⋯ menu with Rename (inline field) and Delete (confirm dialog), own stacks only.
- **Header** says "Built from 4 of 6 releases" once there are picks, else "6 releases"; Lately says "Built from 6 of 312 buyers of 6 releases". Common ground's result carries no buyer total, so the "312 buyers" of the mockup shows only in Lately. No "updated N min ago" (dropped 2026-11-30).
- **No *Include wishlisted*** button on "everything filtered", since the worker doesn't take it yet.
- **Row menu:** a ⋯ menu on every release row (Also bought, For you, New from follows, the Stack tab) with *Add to <active>*, *Add to another stack…* (a sub-menu of your own stacks, then *New stack…*) and *Not for this stack*. Rows get them through `StacksProvider`, one `listStacks` per mounted UI. Seller known = the row has a band or label hide scope (both come from stored ids). Without one, Add shows disabled with "Open the release on Bandcamp to add it" as a hint line under it rather than a tooltip, since a disabled menu item can't take focus.
- **Re-sort** follows Also bought: pushes re-sort the rows until one plays; then a Re-sort button applies the new order. Scrolling the panel doesn't hold the order in the Stack tab.
- **Ready callout:** once per read you started ([D59](D59-stack-ready-only-after-your-read.md)): when that stack is done (nothing reading, queued or held by the budget) and has picks, the collapsed sidebar, on release pages and the profile, shows "<name> is ready · N picks" with Open and Not now. It takes the place of the §30 nudge while it shows. A stack that finishes while it's open in the Stack tab gets no callout.
