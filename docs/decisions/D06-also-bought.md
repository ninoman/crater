# D06. Also bought (Phase 4)


Code: `src/scoring/alsoBought.ts` (pure), `src/db/repo/alsoBought.ts` (gathering), `src/background/recommend/` (running it). Decided 2026-10-20.

## Match index: the risk-checkpoint fallback, applied up front

- **Measured first.** Reading the raw `ownership` rows of 300 supporters (300k rows) took about 1 s in fake-indexeddb, so plain index reads miss the 200 ms target before scoring even starts. The ROADMAP's P4 fallback ("precompute per-item owner counts") is therefore built in from the start, as schema v3:
  - `fanMatches`: each fan's distinct collection matchKeys, one record per fan.
  - `matchOwners`: per matchKey, how many fans' collections hold it.
- **They're derived from `ownership` and never drift from it.** Every ownership write (`putOwnership`, `removeOwnershipExcept`, `addSupporterOwnership`) recomputes the touched fans' lists from their rows in the same transaction (`refreshFanMatches`). Wishlists don't count as owning. The v3 upgrade builds both tables from existing rows.
- **Each record also holds `trackIds`** (the album tracks the fan owns) **and `partialIds`** (the matchIds they hold only through tracks). Only crate mate overlap reads them (§7). Both are empty for a fan who buys whole albums. Added in schema v6, whose upgrade rebuilds every record from `ownership`.
- **Keys are stored as numbers.** `keyToNumber` maps albums to `+id` and tracks to `−id`, and each fan's list is a sorted `Float64Array`. Strings cost about twice as much to read and count, and made garbage collection the bottleneck in a big heap.
- **The roadmap's "move scoring to an offscreen document" wasn't needed.** A re-score takes 39 ms at 300k rows and 88 ms at the caps (500 supporters × 2,000 items, about 1M rows), both in fake-indexeddb, which is slower than Chrome's IndexedDB. Check: `pnpm perf` (`tests/perf/`, kept out of `pnpm test` because it seeds for ~10 s). An earlier string-based version measured ~580 ms at full size; part of that gap was the test seeding everything in one huge transaction, which fake-indexeddb handles badly.

## Scoring

- **Supporters N** = fans other than you who own the release's matchKey (from the `ownership.matchKey` index, so track buyers and album buyers alike) **and whose collection has been read** (`done` or `partial`). Queued, private and failed fans don't count, so "7 of 32 supporters" always means 7 of the 32 we can actually see.
- **co(i)** = how many of those N lists contain i. Each list holds distinct matchKeys, so a fan with two tracks of an album counts once. Drop co < 2.
- **Lift uses the local base rate:** `lift = (co / N) / (owners(i) / population)`, where `owners(i)` comes from `matchOwners` and `population` is every fan with a known collection apart from you. This overrides the spec's unstated base rate. Bandcamp-wide counts would need the total number of Bandcamp fans, which we don't know, and they'd rank your own scene's staples high everywhere. Local lift answers "more common among this release's buyers than among everyone you've dug through". With only one release scanned, lift is about 1 for everything and the ranking falls back to plain co.
- **Lift is capped at 10**, then `score = co × ln(1 + lift) × (1 + 0.5 × crateMateShare(i))`. The crate mate boost is below.
- **Pruning:** candidates come in falling co order, and owner counts are fetched 200 at a time. No candidate can score more than `co × ln(1 + 10) × (1 + 0.5 × s)`, where s is the highest crate mate share among the candidates, so the loop stops as soon as the next candidate's ceiling is below the 30th-best score. Inside a chunk, candidates whose own ceiling can't reach the list are skipped. In the perf data that means 200 lookups out of ~46k candidates.

## Crate mate boost (Phase 5)

Code: `crateMateBoosts` in `src/scoring/alsoBought.ts`; `gatherAlsoBought` reads the crate mate scores. Decided 2026-10-20.

- **Only crate mates among the release's scanned supporters count.** They are the fans whose collections the co-counts come from, so the boost says "some of these co-owners are people whose taste matches yours". A crate mate who doesn't own the release says nothing about its buyers, and leaving them out means no extra reads.
- **crateMateShare(i) = min(1, Σ score(F) / score(best crate mate))** over the crate mate supporters F who own i, using every crate mate on the stored leaderboard (top 200, §7). Your closest crate mate alone, or two crate mates half as close, gives the full share. Dividing by your best crate mate's score keeps the boost independent of how big crate mate scores happen to be, which varies with collection sizes.
- **Multiplier `1 + 0.5 × crateMateShare`, so at most ×1.5** (`CRATE_MATE_BOOST_MAX`). It's multiplicative so it scales with the evidence: at the same lift, a release your crate mates own can pass one with up to 1.5 times as many co-owners, never more. Bounded, so crate mates re-order close calls without drowning out what the supporters as a whole bought. Crate mates flagged as label clusters already carry ×0.3 in their score, so they barely move anything.
- **The reason line says so:** "7 supporters have this so far, 2 are your crate mates". It leaves out how many supporters were scanned: "so far" says the count can grow without the technical detail.
- **Cost:** none measurable. `pnpm perf` now also seeds a full 200-crate-mate leaderboard with 50 crate mates among the 300 supporters, and medians were the same with and without it (~70 ms on a loaded machine).
- **Filters:** the release itself, hidden releases, releases you own or wishlisted *as a whole*, and albums you own a track of (§3.8). Wishlisting a single track keeps the album in.
- **Display:** rows point at the album. If no scanned collection holds the album itself, only tracks of it, the row shows one of those tracks (title and link) until the album turns up. The reason line doesn't say whether owners bought the album or only tracks.
- **`weights.ts`** implements `w(i)` and `supporters(i)` (album count, then track count, then owners we've seen). *Fixed 2026-11-10:* for crate mates the album's count is taken from the album's own record even when you own only a track of it. Before, it came from the records you own, so one track with 2 buyers gave a 37-owner album w = 0.5, the most of anything in the collection, and put a fan sharing only that release at the top of the Lately board. Phase 4 only uses `supporters(i)`, to order fallback picks. `w(i)` is for crate mates and For you.

## Whose buys count (changed 2026-10-25)

Before, every page scored the whole matchKey (§3.8), so every track of an album showed the album's list. On a compilation that list is what fans of all its other artists bought. Now `releaseBuyers` (pure, `scoring/releaseBuyers.ts`) picks the owners, each with a vote weight:

| Page | Album / EP | Compilation (§17) |
| --- | --- | --- |
| Album page | Album buyers + buyers of any of its tracks | Buyers of the whole comp only |
| Track page | Album buyers + this track's buyers | This track's buyers ×1, comp buyers ×`COMP_BUYER_WEIGHT` (0.5) |

- "This track's buyers" are collection rows for the track plus the track page's listed supporters. Buyers of the album's other tracks drop out of a track page.
- On a single-artist album a single-track buyer is the same audience as an album buyer, so the album page keeps them. A comp's track buyers came for one artist, so the comp page leaves them out.
- At full weight a comp's buyers, the same fans on every track, would usually outnumber the track's own and the lists would converge again. A fan who bought both counts fully.
- The weight multiplies `voteWeight`, and N in the lift is Σ weights, so a half-weight fan is half a trial as well as half a vote. Weights are ≤ 1, so votes stay ≤ co and pruning stays valid. Crate mate boosts and the warm-up's "supporters read" count fans unweighted.
- The release's matchKey is still what's excluded from the picks, so a track page never recommends its own album.
- **"Count album buyers" switch (added 2026-11-03).** On a track of an album the sidebar shows a switch, on by default and remembered across pages. Off, only the track's own buyers count (its collection rows and listed supporters), for a list about this track rather than the album. Album pages ignore it. The scan and its progress header are unchanged: album buyers are still read, they just don't vote. The reason line reads "N buyers of this release have it", not "supporters", because N takes in owners found in other scans, beyond the page's supporter list.

## Small-release fallback

- A release counts as **small when fewer than 8 fans other than you are known to own it**, scanned or not.
- Small releases get **same-artist and same-label picks** from the local `items` table: other releases with the same selling account or the same `labelId`. Same seller and same artist name means "More from this artist". Same seller with a different artist name means the account is a label's, so "From the same label". A matching `labelId` reads "Also on <label>".
- Album tracks are skipped. Order: same artist first, then by `supporters(i)`, highest first. These picks come after the co-owned ones, up to 30 rows in all.

## Re-scoring and the message bus

- The worker scores on request (`getAlsoBought`, when the sidebar opens or after a hide). It also re-scores **watched releases** (the ones open in tabs, §5) after every 5 supporters scanned, after the last supporter, and when the supporter list is complete. Results go out as the `alsoBought` event. The 5-fan counter lives in memory, so a killed worker restarts it from zero.
- **The sidebar keeps its order through re-scores once you've played a row or scrolled the list** (2026-11-03, `hooks/keptOrder.ts`). Before that, re-scores re-sort it, since you're not yet working through it. After it, rows already shown stay where they are, rows that drop out go, and new ones join at the bottom, so nothing moves under the pointer or the play-through queue. When the latest ranking differs, a re-sort button shows in the panel header (which stays put while the list scrolls) and applies it.
- `releaseOpened` now carries the page's parsed `ReleasePageItem`, and the worker saves it. Scoring and the fallback therefore know the release before its scan job runs, even while the queue is paused.
- **Hidden releases** live in the `hidden` store, keyed by matchKey (so hiding an album hides its tracks too). Every scorer must respect them. There's no "unhide" yet; that's Phase 7 (popup). *Changed 2026-10-24: artists and labels can be hidden too, and the popup can unhide (§22).*
- **Parser broken:** the scanner records the last `ParserError` as `parserError` in its state. It's cleared when a job of the same kind succeeds, so one odd page doesn't look like a broken parser for good. The sidebar shows "Parser broken" in place of an empty list, or as a notice above existing rows. The popup shows it too. *Changed 2026-11-04: the scanner counts `ParserError`s in a row per kind (`parserFailures`, `scanner/parserHealth.ts`), and "Parser broken" shows only after 3 in a row of one kind. A success of that kind resets its count. One odd page (a fan with an unusual header) used to raise it, and with nothing of that kind left to succeed it stayed up. The queue never stopped for it, so the notice no longer says scanning has stopped, and it shows the latest error message. Every scanner failure goes to a 50-entry log (`background/errorLog.ts`), which the notice's "Copy diagnostics" and the popup's Data tab copy to the clipboard with the version and scanner status.* *Changed 2026-11-06: a count only resets when that kind parses again, so after a passing glitch the notice could stay up for days (a `followReleases` run ends until next week's round, a `profile` run until the next seed fan). Each failure now keeps the failed job (`retry`: its spec and priority), and the notice has **Try again**, which re-queues that job first in line at its own priority (not FOREGROUND, so a seed list still queues its fans as seed fans). The notice says "Retrying…" while the job is queued. A pass clears the run, a fail renews it with a fresh message, so the user learns which it was. Failures stored before this have no job: Try again just clears them.*

## Gaps

- ~~**Wishlist from the sidebar isn't wired up.**~~ Done 2026-11-11: rows have a heart and a cart button (§28).
- **Track-only buyers of an album aren't listed as its supporters** (§3.8). This is still unmeasured: watch for albums whose supporter list looks small next to their `also_collected_count`.
- **Preview plays in our own `<audio>`, not Bandcamp's EmbeddedPlayer** (changed 2026-10-21). The embed is a cross-origin iframe, so we couldn't start it from the Preview click or give it a seek bar. Now the worker fetches the release page (`getPreview`) and reads each track's `file["mp3-128"]` from `data-tralbum`. Those URLs are signed and expire, so they're fetched when a preview opens, never stored. Playback starts at the track the most stored fans bought on its own (`trackBuyerCounts`, `scoring/previewStart.ts`; added 2026-11-04), since that's usually why the release came up, and on a compilation it's the one artist its buyers came for. Ties go to the earlier track, and with no single-track buys it starts at `featured_track_id`. It moves on to the next track at the end, and previous / next step through the tracklist. Media loads aren't subject to CORS, so the content script plays the bcbits.com stream directly.
