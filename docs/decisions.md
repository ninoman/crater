# Phase 0 findings and decisions

Recon done on 2026-10-19, logged out, with curl against live bandcamp.com. Raw responses are in `tests/fixtures/` (see its README). This file replaces the "to verify" notes in the spec.

## 1. Confirmed data sources

### Release supporters (the spec's biggest open question): solved

- **First page** is in the HTML, in `<div id="collectors-data" data-blob="…">`:
  - `thumbs`: up to 80 supporters, each with `fan_id`, `username`, `name`, `image_id` and `token`
  - `reviews`: up to 6 supporters who wrote a "why" blurb
  - `more_thumbs_available` and `more_reviews_available` flags
- **More pages** (found in Bandcamp's `tralbum.js`, then tested):
  ```
  POST https://bandcamp.com/api/tralbumcollectors/2/thumbs
  Content-Type: application/json
  {"tralbum_type": "a" | "t", "tralbum_id": 3149089081, "token": "<last token seen>", "count": 100}
  → {"results": [...], "more_available": true}
  ```
  `/api/tralbumcollectors/2/reviews` takes the same body and paginates reviewers.
- **Reviews and thumbs are disjoint**, so `supporters = reviews ∪ thumbs`. Page both.
- **Token format:** `1:<purchase unix ts>:<fan_id>:<is_review 0|1>:1:0`. The purchase time comes for free.
- Rows from page 2 onward also include `url`, `item_type` (`a` = digital, `p` = physical package) and `mod_date`.
- **No total count** is returned. Use `also_collected_count` (below) instead of paging to the end.
- No session needed.

### Fan collection and wishlist: work logged out

- `POST /api/fancollection/1/collection_items` and `/wishlist_items` with `{fan_id, older_than_token, count}` → `{items, more_available, last_token, tracklists, ...}`.
- Page tokens look like `<purchase unix ts>:<tralbum_id>:<a|t>::`.
- **`last_token` always points at the 20th item, whatever `count` is** (found 2026-10-20: at batch 100, each page overlapped the next by 80 items). Every item carries its own `token`, so page on from the **last item's** `token`, not `last_token`.
- **A synthetic first token works:** `"<now unix ts>::a::"`. Supporter rows already give `fan_id`, so a fan scan **doesn't need to fetch the fan's profile page**, which saves one request per fan.
- **`count` is accepted up to at least 500.** One request returned 500 items in 1.2 MB and 3.6 s. The site itself uses 20.
- Every collection item carries:
  - `tralbum_type` + `tralbum_id`: the release key
  - `item_type` (`album`, `track` or `package`). Packages point to their album's `tralbum_id`, so physical purchases fold into the album automatically.
  - `band_id`, `band_name`, `url_hints.subdomain`, `item_url`, `item_art_id`
  - `purchased` (date string)
  - **`also_collected_count`: how many other fans own this release.** This is the rarity weight input, and it comes with every collection item, so you never fetch it separately.
  - `label` and `label_id`, **but only on about half the items** (correction, 2026-10-20: the original recon missed them). They're set when a release is on a label and sold from the artist's own account. When a label sells from its own account, `band_id` is the label and `label` is empty. See §3.3.

### Release metadata

- `data-tralbum`: `id`, `item_type`, `artist`, `art_id`, `url`, `current.band_id`, `trackinfo[]`, and for tracks, `album_url` and `current.album_id`.
- ld+json gives `publisher` (the selling account, with `band_id`), `keywords` (tags), `datePublished` and `numTracks`.
- `<meta name="bc-page-properties">` has `item_type` and `item_id`. `og:image` gives the cover. `twitter:player` gives the EmbeddedPlayer URL, ready to use for previews.

### Fan profile page (`#pagedata`)

- `fan_data`: `fan_id`, `username`, `name`, `followers_count`, `is_own_page`, …
- Following lists (`following_bands_data`, `following_fans_data`) and their endpoint: see §8.
- `collection_data`: `item_count`, `hidden_items_count`, `last_token`, `batch_size`
- `wishlist_data`: `item_count`, `hidden` (whole wishlist hidden), `last_token`
- `identities.fan`: `null` when logged out. This is how the logged-in user is detected.
- `item_cache.collection`: the first 20 items, in the same shape as the API.

### Error shapes

| Case | Response |
| --- | --- |
| Unknown `fan_id` | HTTP 200, `items: []`, `last_token: null` |
| Malformed token | HTTP 200, `{"error": true}` |
| Hidden wishlist | HTTP 200, `{"error": true}` (identical) |
| Unknown username page | HTTP 404 |
| Logged-out `/settings` | HTTP 303 → `/login` |

Parsers must check for `error: true` on 200 responses, not just the HTTP status.

## 2. Answers to the spec's open questions

| Question | Answer | Status |
| --- | --- | --- |
| Does `collection_items` need a session for public collections? | **No.** Collections, wishlists and supporters all work logged out. A session only matters for your own hidden items: logged in, your own page has `hidden_data` and the synced collection count is above the logged-out one (see "Confirmed with a real account" below). | Answered |
| Private or hidden collections? | No fully private collections turned up in 50 sampled supporters. Bandcamp hides at the item level (`hidden_items_count`) and the whole-wishlist level (`wishlist_data.hidden`). Of the 50, **0 had hidden collection items** and **9 (18%) had hidden wishlists**. A hidden wishlist makes `wishlist_items` return HTTP 200 `{"error":true}`, **the same response as a malformed token**, so the scanner can only tell them apart with the first-page synthetic token. Impact is low: the MVP only reads *your own* wishlist. A fan is marked `private` only if `collection_items` errors on the first page (see "Private fans" below). | Answered |
| Tracks vs albums | **Decided (2026-10-20): owning a track counts as a match with owning its album.** Track-from-album buys are common in underground scenes. The link is cheap: a collection item's `album_id` matched the track page's `album_id` in 10 of 10 sampled tracks, so no extra requests are needed. Standalone singles have `album_id: null` and stay their own item. How this works is in §3.8. | Decided |
| Private fans | **Decided (2026-10-20): ignore them.** If a fan's collection can't be read (`collection_items` errors on the first page), set `status = private`. Leave them out of crate mates, scoring and the fan count `N`, and show nothing in the UI. | Decided |
| Name | **Decided (2026-10-27): Crater.** It replaces the working name "Dighead". The IndexedDB keeps the name `dighead` so existing local databases stay readable. | Decided |

## 3. Changes to the spec's design

1. **Item key = `tralbum_type + tralbum_id`**, never `item_id`, so packages map onto their album.
2. **`supporters(i)` = `also_collected_count + 1`**, read from any collection page that contains the item. Fall back to the count of scanned owners only if it's missing. `items.supporterCount` gets filled for almost every item.
3. **Label = `label_id` when a collection item has one, otherwise the selling account** (`band_id` / `url_hints.subdomain`). `items` keeps `label` and `labelId` from collection pages; release pages only show the label's name (ld+json `recordLabel`), not its id, so a release-page save keeps whatever collection pages said. A label that sells from its own account shows up only as the selling account. For the label-cluster flag, measure "share of that seller's catalog" against the seller's items in the local DB for the MVP. A real catalog count would need one fetch of `<subdomain>.bandcamp.com/music` per seller, which can come later.
4. **Fan scans skip the profile page.** Start `collection_items` with a synthetic token, and take `username`, `name` and `image_id` from the supporter row. `fans.collectionSize` stays unknown until the last page, or until you open that fan's profile.
5. **Batch size 100 for collections**, paging on from the last item's `token` (see §1). That's up to 20 requests to hit the 2,000-item cap, instead of 100 at batch 20. 500 works too, but responses get big and slow. 100 is a polite middle ground.
6. **New cap: supporters per release.** Promises has about 18,400 supporters, which would be 184 supporter pages before scanning a single fan. Default to the **most recent 500 supporters** (first page plus about 5 requests), and make it a setting.
7. **`ownership.purchasedAt`** comes from the item's `purchased` field, or from the supporter token's timestamp.
8. **Matching uses a `matchKey`, not the raw item key.**
   - Each item still keeps its own `itemKey` (`a123` or `t456`), so the UI can show exactly what someone bought.
   - `items.albumKey` holds `a<album_id>` for a track that belongs to an album, and is null otherwise.
   - `matchKey = albumKey ?? itemKey`. It is copied onto every `ownership` row and indexed, so all overlap and co-ownership queries stay index reads.
   - Effects:
     - You own album A and a crate mate owns one track from A: **match.**
     - Two people own different tracks from A: a match for co-ownership and recommendations (Also bought, For you), since it's the same release group. **Not a match for crate mate overlap** (changed 2026-10-21, §7).
     - Rarity weight uses the album's `also_collected_count` when it's known, otherwise the track's.
     - Recommendations are ranked per `matchKey` and point at the album, with a reason such as "2 crate mates own tracks from this".
     - If you own a track of A, A is left out of recommendations, as if you owned A (changed 2026-10-22: buying a track almost always means you've heard the album; before, A stayed in, tagged "you own 1 track"). Wishlisting a track of A keeps A in.
   - Track-only buyers don't appear in the album's supporter list. For your own releases, seeding lists each track you own as well as the album (§ seeding, 2026-10-29). For a page you open, it's still open: pulling them would cost one supporters request per track.

## 4. Syncing your own collection (Phase 2)

- **Who you are** comes from `#pagedata` → `identities.fan` (`id`, `username`), which is on fan, album and track pages. The content script sends only that element to `parseViewer`, not the whole page. It reports it to the worker on every Bandcamp page view (`pageSeen`).
- **Your owned and wishlisted items are your `ownership` rows** (`source` = `collection` or `wishlist`). `me` only holds who you are and `syncedAt`. Item metadata goes into `items` with the same mapper as fan scans, keeping any tags from release pages.
- **Two sync modes:**
  - *full*: page everything, then delete your rows that weren't seen, so removed wishlist items go away. It runs on first detection, when the logged-in fan changes, after a sync that never finished, and from the popup's Re-sync button.
  - *incremental*: stop at the first page whose items are all known, so it usually costs 1–2 requests per list. It runs on browser startup, on the purchase page, and on any page view when the last sync is over 24 h old. It can't see removals.
- **Wishlist first, then collection**, so an item you bought since wishlisting ends up as `collection` (same `[fanId+itemKey]` row).
- **Hidden wishlist:** if your wishlist errors on its first page, the sync keeps going with the collection.
- **Pace:** your own sync waits the scanner's pace (1–2 s by default, scaled by the adaptive factor, §5) between pages but doesn't count against the daily budget. Each wait re-reads settings from `chrome.storage`. Because that's an extension API call, it keeps the service worker alive through a long sync. If the worker is killed anyway, `syncedAt` stays unset and the next trigger runs a full sync again.
- **Purchase page (confirmed 2026-10-20, `purchase-confirmation.html`):** checkout (`/cart/checkout?…`) 303s to `https://bandcamp.com/download?cart_id=…&sig=…&from=checkout`. The page drops `from` from the address bar after load, so content scripts match on `/download` with a `cart_id` param. Re-downloads from your collection use `/download?from=collection&payment_id=…&sig=…&sitem_id=…` with no `cart_id`, so they don't trigger a sync.
- **Confirmed with a real account (2026-10-20):** the worker's session cookies reach the API. A wishlist that is hidden publicly synced in full (137 items), and the collection count was slightly above the logged-out profile's (1,131 vs 1,127).

## 5. Network and the scanner (Phase 3)

Code: `src/background/scanner/`, with the queue repo in `src/db/repo/queue.ts`. Decided 2026-10-20.

- **All network goes through the service worker.** Content-script fetches fail CORS on artist subdomains, so content scripts only send messages.
- **Custom-domain releases are read from `bandcamp.com`, never fetched** (changed 2026-10-31). A custom domain 303s to the band's subdomain, and without host permission for the domain that redirect fails CORS. The mobile API can't name the subdomain: its `bandcamp_url` is the custom domain too. So a release whose URL isn't on `bandcamp.com` takes its item from `tralbum_details` (one job run), and its supporters from `tralbumcollectors` starting at `1:9999999999:a::`, thumbs then reviews, where the page would have embedded the first ones. Previews read `streaming_url` from the same response. `tralbum_details` needs the selling band: the stored item's `bandId`, or for an album only known from a track, the track's. With neither the job is dropped without a request. The artist on a track's response is the account, not the track's artist.
- **One request per job run.** A `release` job and a `fan` job each send exactly one request per run and save a `cursor` (the next token) in their `queue` row. Effects:
  - A killed worker loses at most one request. The job resumes from its cursor rather than starting over.
  - A release page opened mid-scan gets the very next request, instead of waiting for a 2,000-item fan to finish.
  - The budget counts each request **before** it's sent, so a request cut off by a kill still counts.
- **Closing a release takes it off the queue** (2026-11-04). The worker keeps which release each tab shows (`releaseTabs.ts`, session storage). When the last tab showing a release closes, or that tab opens another release, its job and the fan jobs its list queued (`via`) are deleted, at priorities 1–2 only. Your own releases stay (the seed would queue them again), and fans another open release lists stay. A supporter page in flight as the tab closes can still queue its fans.
  - Opening and closing a release tab run one at a time (`openRelease`, `closeReleaseTab`): both read-modify-write session storage, so overlapping calls (restored tabs) would erase each other's tab and watched entries.
- **Priority bump = foreground release.** Opening a release page moves its job and its supporters' jobs to priority 1, and moves any other priority-1 jobs back to 2. **This changes the spec**: if nothing moved back, every release you'd ever opened would sit at 1, and "jump to priority 1" would no longer put the new one first. Within a priority, jobs run by `nextAttemptAt`, then `rank`, then insertion order (changed 2026-10-21: `rank` orders a release's supporters by expected overlap, §12; before it, supporters were scanned in page order).
- **Seeding from your own collection** (`scanner/seed.ts`). Without it, the crate mates pool only held supporters of pages you happened to open. After each successful sync of your own collection, a `release` job is queued for each release you own:
  - Collection only, not the wishlist. When you own the album, one job for the album. When you own only tracks of it, one job per track you own plus one for the album (changed 2026-10-29: before, only your newest track was listed, which missed both the album's buyers and the buyers of your other tracks). The album's URL is only on a track page, so the first seed track job queues the album job (`releaseJob.ts`, SEED priority only, so opening a track page doesn't).
  - Releases whose supporter list is fresh (7 days) are skipped. A full sync seeds every release you own. An incremental sync seeds only the releases holding items it added, so the daily resync doesn't re-list your whole collection each week.
  - **Three priorities:** 1 = the open release, 2 = releases opened earlier, 3 = seed (its fans at 3.25, below). A page you open always goes first, and supporters of pages you opened aren't starved by a 1,000-release backlog. `focusRelease` only moves priority-1 jobs back to 2, so seed jobs stay at 3 unless you open that release. `enqueue` never lowers a priority, so seeding never demotes a release that's already queued higher.
  - **Order within seed:** a seed job's `nextAttemptAt` is its purchase time negated, so newer purchases run first, even when a later incremental sync adds them behind an older backlog. Negative times are always due. The newest purchase in a matchKey group counts; unknown dates go last.
  - **Pages you open go vertical, the seed backlog horizontal** (changed 2026-10-29; before, seed went vertical too).
    - *Priorities 1–2:* fans inherit their release job's priority and place in line (its `nextAttemptAt`). A release's supporters are scanned before the next release at that priority starts, so the release you're reading fills in fully and its Also bought is complete soon.
    - *Seed:* a seed list's fans wait at priority 3.25 (`SEED_FANS`), due now, behind every seed list. So every supporter list of your releases is read first (~1–6 requests each), and only then their fans. Why: seeding feeds crate mates and For you, which reward overlap across your releases, not depth on one. Depth first spent the budget on one-off buyers of your newest release while your closest crate mate sat behind your 200th.
    - *The order across releases* (`seedFanOrder`, `scanner/seedFans.ts`) comes from what's already stored, so it's free: a supporter list writes an ownership row per fan ("Supporters are owners" below), so an unscanned fan's `fanMatches` holds the lists of yours they're on, once per matchKey (album and track lists count once). Fans on two or more of your releases go first, then by Σ w(i) over the releases they share with you (w(i) = 1 / log2(2 + supporters), `weights.ts`), so two rare releases beat two hits. Fans you follow go first (§16). Ties keep queue order. No seller bonus: it's a per-release signal.
    - *When it ranks:* as a seed list finishes and no other seed list is due, after a seed list fails (dropped or retrying, so it doesn't hold the backlog up), and after a sync that leaves no seed list due. A seed list landing later, from an incremental sync or a retry, ranks the waiting fans again. Ranking reads every waiting seed fan, so it runs once per backlog, not once per list. Scans that have started keep their place.
    - The v20 upgrade (and importing an older backup) moves seed fan jobs from 3 to 3.25, due now. They're ranked at the next point above.
  - **Screening seed fans** (changed 2026-11-04): a seed fan is read in full only when they share enough with you. Why: in one real backup (908 releases) 65,400 seed fans were waiting, about 515,000 requests or 17 days, and the fans still waiting were on 1–4 of your lists, where 1–2 in 1,000 scanned fans became a top-200 crate mate (23% for fans on 20+ lists). The bar is Bandcamp's in-common count from the fan's profile page (§12), at least `seedInCommonCutoff(yours)` = 1 per 180 of your releases, rounded up, between 1 and 5 (`scoring/supporterRank.ts`). Among 3,303 profiled fans in that backup, 5 kept 58 of the 59 top-200 crate mates and all 16 top-50 while reading 28% of them; 10 lost 11. Chance overlap with a stranger grows with your collection, so a 50-release collection asks for 1. Measured on one collection only, so the curve below 5 is reasoned; the cap stays at 5 because scanning extra fans only costs time. A similarity cut-off (count / √(yours · theirs)) did worse, since Bandcamp counts in-common differently from our overlap.
    - Fans you follow, and fans whose stored lists already show the bar (`fanMatches` ∩ yours, a floor on in-common), are read without the profile. The rest get one profile request (`seedFanStep.ts`); below the bar the job ends and the fan stays `queued` with no job, so they drop out of "fans scanned" totals and a page you open still queues them as usual. A 404 or an unreadable profile reads them in full, like §12.
    - The profile's time is stored (`profiledAt`). A seed list read again within 30 days doesn't re-queue fans a profile ruled out (`profileRulesOut`), so a full re-sync doesn't spend a profile request on each again.
    - Logged out there's no count, so seed fans are read in full as before.
  - **First fans ahead of the lists** (added 2026-11-13). When the 100th seed list is in (`FIRST_FANS_AFTER_LISTS`, only if you own more than 100 releases), the 60 best waiting seed fans (`FIRST_FANS`, the same order as above, followed fans first) move to `SEED_FIRST_FANS` = 2.75, ahead of the unread lists. Why: a first compute is not the wait (1.4 s for 30,000 fans against 1,000 releases, `tests/perf/crateMates.perf.ts`); the lists are. With 1,000 releases they take about 15 minutes, and until a fan is read there is nothing to compare, so the Crate mates tab sat empty. It runs once, at exactly the 100th list. The 60 still get the profile screening (`seedFirstStep` runs at 2.75 and above), so they are candidates, not crate mates. The 100 and 60 are reasoned, not measured.
  - **Budget:** seed jobs share the daily budget (30,000 by default) and simply take what's left after priorities 1 and 2. A large collection won't finish in a day (one release can mean ~6 supporter pages plus up to 500 fan scans), which is why the order matters. Your own sync stays outside the budget (§4).
  - The popup shows "N / M your releases scanned": matchKeys whose every list above exists (any age), out of the matchKeys you own.
  - The `seedFromCollection` setting (default on) turns it off. Turning it off stops new seeding only: already-queued seed jobs keep running until they're done, you pause the scanner, or you clear the data.
- **Failures come in three kinds** (`scanner/outcome.ts`):
  - *throttled*: HTTP 429, 5xx, **or no response at all** (offline, DNS, 30 s timeout). The whole queue pauses and the job stays as it is, with no attempt counted. Network errors are in this group because being offline is never one job's fault. Counting them per job would burn every job's retries in seconds.
  - *permanent*: another 4xx, a `ParserError`, or a `{"error": true}` other than a fan's first page. The job is dropped, and a dropped fan gets `status = error`.
  - *transient*: anything else, which is probably our own bug (e.g. a DB error). The job is retried after 60 s, then 120 s, then dropped.
- **Offline vs. Bandcamp pushing back:** both use the same back-off, but a back-off started by a request with no answer is flagged `offline` in the scanner state, and `getScannerStatus` reports it as `pause.reason = 'offline'`, plus `online` from `navigator.onLine`. The UI says "You're offline" only when the browser agrees. While `navigator.onLine` is true it says "Requests aren't getting through", since a run of unanswered requests can have other causes (2026-10-30: real-world false alarm while online). Neither says "Bandcamp asked Crater to slow down". The flag clears on the next successful request. **Try again:** the "Requests aren't getting through" banner has a button that retries at once, and so does Pause then Resume. Both clear a no-answer back-off but keep the failure count, so a failed try pauses again after one request (with a fresh 60 s wait) instead of five, and costs no job a retry attempt. A back-off Bandcamp asked for stays, because resuming must not skip `Retry-After`.
- **Back-off:** honour `Retry-After` (seconds or an HTTP date). Without it, wait 60 s and double the wait after each consecutive throttled request, up to 1 h. The first successful request resets it. The pause lives in `chrome.storage.local` (`scanner` key), so it survives a killed worker and a browser restart.
- **Adaptive pace (2026-10-28):** the pace setting is the starting range, and a factor in the scanner state multiplies it. Every 10 requests sent without a throttle shrink the factor by 10 %, down to 1/3 (three times as fast; was 0.5, twice, until 2026-11-30). *(Was every 100, changed 2026-11-30 so the popup's pace moves with each batch.)* Each throttled request (429 or 5xx, not offline) doubles it, up to 4, and restarts the count. The wait never drops below 0.5 s, half the 1 s settings floor: you can't type a wait under 1 s, but a long calm stretch (at least 700 requests) can earn one, and one throttle doubles it again. With the Fast defaults that tops out at 0.5–1 s. The factor persists with the rest of the scanner state, so a slow-down Bandcamp asked for isn't forgotten on restart. Your own sync uses the same factor but doesn't move it. Why: 50 of 50 requests at the default pace came back fine, so the default was likely too cautious, but we don't know Bandcamp's real limit; this finds it per user instead of guessing. **Fast is the default, and Gentle is gone (2026-10-28):** showing results quickly matters more than extra caution we have no evidence for. The defaults are now the Fast preset, 1–2 s and 30,000 requests a day (was 1.5–3 s and 10,000). Normal stays as the slower choice, at 1.5–3 s and 15,000. If users report many blocks, lower the defaults again.
- **Faster recovery after a throttle (2026-11-02, every 10 since 2026-11-30):** while the factor is above 1, every 10 calm requests shrink it by 20 %, stopping at exactly 1; below 1 the 10-request, 10 % rule above still applies. Why: after two throttles the factor sat at 4, and climbing back with the old 100-request rule took over an hour at a 4–8 s wait, which made a scan look stuck. Going back to the pace the user set isn't probing Bandcamp's limit, so it needn't be as cautious; from the slowest factor it now takes 70 requests, about 4 minutes. Another throttle on the way still doubles the factor. Risk: the faster steps may draw more throttles; each one doubles the wait again.
- **Lock:** `chrome.storage.local` holds the lock as `{owner, heartbeatAt}`, with the heartbeat refreshed before every request. A lock older than 45 s is treated as left behind by a dead worker. Only one worker instance exists at a time, so in practice this only matters after a kill: the queue resumes on the first 1-minute alarm after those 45 s, usually within 1–2 minutes.
- **Supporter paging:** the first page (up to 80 thumbs and 6 reviews) comes free with the release page. After that, **thumbs come first, then reviews**, 100 per request (fewer for the last one), until the cap. Thumbs are the most recent buyers, which is what the cap means ("500 most recent").
- **Supporters are owners.** Each supporter gets an `ownership` row for the release (`source = collection`, `addedAt` from the token, as in §3.7). That way a fan counts as an owner even when the release falls outside their newest 2,000 items. An existing row is never overwritten.
- **Fan status** after a scan:
  - `quick` (added 2026-10-21, §12): only the quick read is in and the full scan is still queued. Also bought counts them, crate mates don't.
  - `done`: the whole collection was read, so `collectionSize` is known.
  - `partial`: only the newest N items were read, because the cap was hit or the API errored after the first page.
  - `private`: `collection_items` errored on the first page (§2).
  - `error`: the job was dropped.

  `done`, `partial` and `private` set `collectionFetchedAt`, so those fans aren't fetched again for 30 days. `error` doesn't set it, so the fan is queued again the next time a release lists them.
- **Freshness windows are constants, not settings:** 30 days for fans, 7 days for a release's supporter list. If the list is fresh, opening the page sends no request for the release itself. It only re-prioritises the release's fans.
- **Release pages are fetched logged out** (`credentials: 'omit'`), to match the fixtures. Nothing on them is personal.
- **Your own sync and the scanner take turns.** The scanner waits while your own sync runs, so only one request is in flight. Your own sync still doesn't count against the budget (§4).
- **Progress:** progress is sent only for **releases open in a tab** (the last 20 opened, kept in `chrome.storage.session`) and only when a fan finishes, to keep the per-fan cost low. It goes to Bandcamp tabs with `chrome.tabs.query({url})` (host permission, no `tabs` permission needed) and `chrome.tabs.sendMessage`.
  - `scanned` counts every supporter with a final status, including `private` and `error`.
  - Known buyers count too (2026-10-31): fans not on the supporter list whose scan has ended and who own the release, found through other scans (same fans as Also bought, `releaseBuyers`), are added to both `scanned` and `total`, without duplicates. Why: the list holds only the newest buyers, so a row could say "26 supporters" under "11 / 80 scanned". Off-list fans still queued stay out: they may wait at seed priority, and the bar has to be able to finish when the listed fans are done.
  - The event carries one field more than the spec, `listed`, so the UI can tell "not fetched yet" (0 / 0, false) from "no supporters" (0 / 0, true).
- **Known limitation:** a re-scan after 30 days adds new items but doesn't remove items a fan no longer has. That's rare, and harmless for scoring at this scale.

### Add release to queue (Phase 5.7)

A "scan supporters" button on each Also bought row sends `queueRelease { itemKey, url }`, which queues that release's job at BACKGROUND priority (never above the page you're reading). Fresh supporter lists (7 days) are reported as "scanned recently" and not re-queued; a job already waiting isn't duplicated, though it moves up from SEED. We chose the row button over a popup URL field because the rows are where you already spot interesting releases, and they carry the item key and url, so there is no URL parsing to get wrong. *Crate mates who own this* rows list fans, not releases, so they get no button.

*Removed 2026-11-11: the button gave way to Add to cart (§28). Opening a release still scans it first, so the dataset grows where you look; a row's button only saved a click.*

## 6. Also bought (Phase 4)

Code: `src/scoring/alsoBought.ts` (pure), `src/db/repo/alsoBought.ts` (gathering), `src/background/recommend/` (running it). Decided 2026-10-20.

### Match index: the risk-checkpoint fallback, applied up front

- **Measured first.** Reading the raw `ownership` rows of 300 supporters (300k rows) took about 1 s in fake-indexeddb, so plain index reads miss the 200 ms target before scoring even starts. The ROADMAP's P4 fallback ("precompute per-item owner counts") is therefore built in from the start, as schema v3:
  - `fanMatches`: each fan's distinct collection matchKeys, one record per fan.
  - `matchOwners`: per matchKey, how many fans' collections hold it.
- **They're derived from `ownership` and never drift from it.** Every ownership write (`putOwnership`, `removeOwnershipExcept`, `addSupporterOwnership`) recomputes the touched fans' lists from their rows in the same transaction (`refreshFanMatches`). Wishlists don't count as owning. The v3 upgrade builds both tables from existing rows.
- **Each record also holds `trackIds`** (the album tracks the fan owns) **and `partialIds`** (the matchIds they hold only through tracks). Only crate mate overlap reads them (§7). Both are empty for a fan who buys whole albums. Added in schema v6, whose upgrade rebuilds every record from `ownership`.
- **Keys are stored as numbers.** `keyToNumber` maps albums to `+id` and tracks to `−id`, and each fan's list is a sorted `Float64Array`. Strings cost about twice as much to read and count, and made garbage collection the bottleneck in a big heap.
- **The roadmap's "move scoring to an offscreen document" wasn't needed.** A re-score takes 39 ms at 300k rows and 88 ms at the caps (500 supporters × 2,000 items, about 1M rows), both in fake-indexeddb, which is slower than Chrome's IndexedDB. Check: `pnpm perf` (`tests/perf/`, kept out of `pnpm test` because it seeds for ~10 s). An earlier string-based version measured ~580 ms at full size; part of that gap was the test seeding everything in one huge transaction, which fake-indexeddb handles badly.

### Scoring

- **Supporters N** = fans other than you who own the release's matchKey (from the `ownership.matchKey` index, so track buyers and album buyers alike) **and whose collection has been read** (`done` or `partial`). Queued, private and failed fans don't count, so "7 of 32 supporters" always means 7 of the 32 we can actually see.
- **co(i)** = how many of those N lists contain i. Each list holds distinct matchKeys, so a fan with two tracks of an album counts once. Drop co < 2.
- **Lift uses the local base rate:** `lift = (co / N) / (owners(i) / population)`, where `owners(i)` comes from `matchOwners` and `population` is every fan with a known collection apart from you. This overrides the spec's unstated base rate. Bandcamp-wide counts would need the total number of Bandcamp fans, which we don't know, and they'd rank your own scene's staples high everywhere. Local lift answers "more common among this release's buyers than among everyone you've dug through". With only one release scanned, lift is about 1 for everything and the ranking falls back to plain co.
- **Lift is capped at 10**, then `score = co × ln(1 + lift) × (1 + 0.5 × crateMateShare(i))`. The crate mate boost is below.
- **Pruning:** candidates come in falling co order, and owner counts are fetched 200 at a time. No candidate can score more than `co × ln(1 + 10) × (1 + 0.5 × s)`, where s is the highest crate mate share among the candidates, so the loop stops as soon as the next candidate's ceiling is below the 30th-best score. Inside a chunk, candidates whose own ceiling can't reach the list are skipped. In the perf data that means 200 lookups out of ~46k candidates.

### Crate mate boost (Phase 5)

Code: `crateMateBoosts` in `src/scoring/alsoBought.ts`; `gatherAlsoBought` reads the crate mate scores. Decided 2026-10-20.

- **Only crate mates among the release's scanned supporters count.** They are the fans whose collections the co-counts come from, so the boost says "some of these co-owners are people whose taste matches yours". A crate mate who doesn't own the release says nothing about its buyers, and leaving them out means no extra reads.
- **crateMateShare(i) = min(1, Σ score(F) / score(best crate mate))** over the crate mate supporters F who own i, using every crate mate on the stored leaderboard (top 200, §7). Your closest crate mate alone, or two crate mates half as close, gives the full share. Dividing by your best crate mate's score keeps the boost independent of how big crate mate scores happen to be, which varies with collection sizes.
- **Multiplier `1 + 0.5 × crateMateShare`, so at most ×1.5** (`CRATE_MATE_BOOST_MAX`). It's multiplicative so it scales with the evidence: at the same lift, a release your crate mates own can pass one with up to 1.5 times as many co-owners, never more. Bounded, so crate mates re-order close calls without drowning out what the supporters as a whole bought. Crate mates flagged as label clusters already carry ×0.3 in their score, so they barely move anything.
- **The reason line says so:** "7 supporters have this so far, 2 are your crate mates". It leaves out how many supporters were scanned: "so far" says the count can grow without the technical detail.
- **Cost:** none measurable. `pnpm perf` now also seeds a full 200-crate-mate leaderboard with 50 crate mates among the 300 supporters, and medians were the same with and without it (~70 ms on a loaded machine).
- **Filters:** the release itself, hidden releases, releases you own or wishlisted *as a whole*, and albums you own a track of (§3.8). Wishlisting a single track keeps the album in.
- **Display:** rows point at the album. If no scanned collection holds the album itself, only tracks of it, the row shows one of those tracks (title and link) until the album turns up. The reason line doesn't say whether owners bought the album or only tracks.
- **`weights.ts`** implements `w(i)` and `supporters(i)` (album count, then track count, then owners we've seen). *Fixed 2026-11-10:* for crate mates the album's count is taken from the album's own record even when you own only a track of it. Before, it came from the records you own, so one track with 2 buyers gave a 37-owner album w = 0.5, the most of anything in the collection, and put a fan sharing only that release at the top of the Lately board. Phase 4 only uses `supporters(i)`, to order fallback picks. `w(i)` is for crate mates and For you.

### Whose buys count (changed 2026-10-25)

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

### Small-release fallback

- A release counts as **small when fewer than 8 fans other than you are known to own it**, scanned or not.
- Small releases get **same-artist and same-label picks** from the local `items` table: other releases with the same selling account or the same `labelId`. Same seller and same artist name means "More from this artist". Same seller with a different artist name means the account is a label's, so "From the same label". A matching `labelId` reads "Also on <label>".
- Album tracks are skipped. Order: same artist first, then by `supporters(i)`, highest first. These picks come after the co-owned ones, up to 30 rows in all.

### Re-scoring and the message bus

- The worker scores on request (`getAlsoBought`, when the sidebar opens or after a hide). It also re-scores **watched releases** (the ones open in tabs, §5) after every 5 supporters scanned, after the last supporter, and when the supporter list is complete. Results go out as the `alsoBought` event. The 5-fan counter lives in memory, so a killed worker restarts it from zero.
- **The sidebar keeps its order through re-scores once you've played a row or scrolled the list** (2026-11-03, `hooks/keptOrder.ts`). Before that, re-scores re-sort it, since you're not yet working through it. After it, rows already shown stay where they are, rows that drop out go, and new ones join at the bottom, so nothing moves under the pointer or the play-through queue. When the latest ranking differs, a re-sort button shows in the panel header (which stays put while the list scrolls) and applies it.
- `releaseOpened` now carries the page's parsed `ReleasePageItem`, and the worker saves it. Scoring and the fallback therefore know the release before its scan job runs, even while the queue is paused.
- **Hidden releases** live in the `hidden` store, keyed by matchKey (so hiding an album hides its tracks too). Every scorer must respect them. There's no "unhide" yet; that's Phase 7 (popup). *Changed 2026-10-24: artists and labels can be hidden too, and the popup can unhide (§22).*
- **Parser broken:** the scanner records the last `ParserError` as `parserError` in its state. It's cleared when a job of the same kind succeeds, so one odd page doesn't look like a broken parser for good. The sidebar shows "Parser broken" in place of an empty list, or as a notice above existing rows. The popup shows it too. *Changed 2026-11-04: the scanner counts `ParserError`s in a row per kind (`parserFailures`, `scanner/parserHealth.ts`), and "Parser broken" shows only after 3 in a row of one kind. A success of that kind resets its count. One odd page (a fan with an unusual header) used to raise it, and with nothing of that kind left to succeed it stayed up. The queue never stopped for it, so the notice no longer says scanning has stopped, and it shows the latest error message. Every scanner failure goes to a 50-entry log (`background/errorLog.ts`), which the notice's "Copy diagnostics" and the popup's Data tab copy to the clipboard with the version and scanner status.* *Changed 2026-11-06: a count only resets when that kind parses again, so after a passing glitch the notice could stay up for days (a `followReleases` run ends until next week's round, a `profile` run until the next seed fan). Each failure now keeps the failed job (`retry`: its spec and priority), and the notice has **Try again**, which re-queues that job first in line at its own priority (not FOREGROUND, so a seed list still queues its fans as seed fans). The notice says "Retrying…" while the job is queued. A pass clears the run, a fail renews it with a fresh message, so the user learns which it was. Failures stored before this have no job: Try again just clears them.*

### Gaps

- ~~**Wishlist from the sidebar isn't wired up.**~~ Done 2026-11-11: rows have a heart and a cart button (§28).
- **Track-only buyers of an album aren't listed as its supporters** (§3.8). This is still unmeasured: watch for albums whose supporter list looks small next to their `also_collected_count`.
- **Preview plays in our own `<audio>`, not Bandcamp's EmbeddedPlayer** (changed 2026-10-21). The embed is a cross-origin iframe, so we couldn't start it from the Preview click or give it a seek bar. Now the worker fetches the release page (`getPreview`) and reads each track's `file["mp3-128"]` from `data-tralbum`. Those URLs are signed and expire, so they're fetched when a preview opens, never stored. Playback starts at the track the most stored fans bought on its own (`trackBuyerCounts`, `scoring/previewStart.ts`; added 2026-11-04), since that's usually why the release came up, and on a compilation it's the one artist its buyers came for. Ties go to the earlier track, and with no single-track buys it starts at `featured_track_id`. It moves on to the next track at the end, and previous / next step through the tracklist. Media loads aren't subject to CORS, so the content script plays the bcbits.com stream directly.

## 7. Crate mates (Phase 5)

Code: `src/scoring/crateMates.ts` (pure), `src/db/repo/crateMates.ts` (gathering and storing), `src/background/recommend/crateMates.ts` (running it). Decided 2026-10-20.

- **Score** = Σ w(i) over the shared releases / √(|M|·|F|), where |M| and |F| are the two `fanMatches` lists (collection only, tracks folded into albums). w(i) uses the album's `supporterCount` first, then a track's, then `matchOwners`. Raw overlap and Jaccard are stored alongside.
- **Shared releases** (`sharedReleases`, changed 2026-10-21): a matchKey you both hold counts when you share the exact item, or one of you owns the album and the other a track of it. **Two different tracks of one album don't count.** Before this, they did (§3.8), and a fan who mostly buys single tracks showed far more in common than Bandcamp's own "in common": for one real fan, 60 against Bandcamp's 21, where 39 of the 60 were albums each side only had different tracks of. With this rule the same pair comes out at 30. The rest of the difference is deliberate: we still count an album against one of its tracks (10 here), and count two shared tracks of one album once. It's computed from the `trackIds` and `partialIds` lists (§6): drop the matchKeys that are in both partial lists unless the two `trackIds` lists share a track of that album.
- **|F| is what we've scanned**, so a collection capped at 2,000 items is compared on its newest 2,000. The size filter uses `collectionSize` once known (a `done` scan), otherwise `scannedItems`. A capped fan's real size is unknown, so `maxCollectionSize` can't catch them yet.
- **Candidates** are fans whose collection was read (`done` or `partial`), as for Also bought. Private, queued and failed fans are left out.
- **Label** = `labelId ?? bandId` (§3.3). A label's catalog is its distinct matchKeys in the local `items` table. Only the labels of releases you own are looked up, since only they can carry an overlap.
- **Label-cluster flag:** more than 50% of the overlap from one label, the fan owns more than 60% of that label's local catalog, **and at least 3 shared releases come from that label**. The last rule is new: local catalogs start tiny (often one release), so one shared release would otherwise flag everyone who owns it. Flagged crate mates are multiplied by 0.3 when `labelClusterDownweight` is on, and the flag is stored either way.
- **The leaderboard keeps the top 200**, replaced in full on each recompute. Fans are scored 500 at a time with a yield between pages.
- **Recompute triggers:** after each finished sync of your own collection, once 15 more fans are read than at the last recompute (was 25 until 2026-10-28), when the Crate mates tab opens and fans were read since, and on install or update. The fans-read count at the last recompute is kept in `chrome.storage.local` (changed 2026-10-29: it was an in-memory counter, and the MV3 worker dies when idle, so during slow scanning it rarely reached 15 and the tab showed a list hours older than its fans count). Only one runs at a time; a trigger during a run queues one more pass.
- **Opening the tab doesn't wait for a recompute (changed 2026-10-31).** A recompute reads every scanned fan, so waiting for it (added 2026-10-29) left the skeleton up for as long as a pass took, and got slower with every fan scanned. The tab now gets the stored board at once while the recompute runs behind it, and the worker sends `crateMatesRecomputed` to fan pages when it's stored, so the tab swaps the rows in place. The board can briefly be older than its fans count; its "updated" time says so. With nothing stored the tab still waits, because "no crate mates yet" could be wrong. `keepAliveWhile` covers each recompute, since no open message holds the worker awake any more.
- **"Crate mates who own this" (sidebar tab):** leaderboard crate mates with the release in their collection, by its matchKey, so track buyers count and wishlists don't. Any owner counts, not just listed supporters, since owners come from every scanned collection. Rows show the crate mate's leaderboard rank, name, overlap and profile link. The list is pushed with each Also-bought re-score (`releaseCrateMates` event), so it doesn't refresh on its own after a crate mates recompute until the next scan step or page load.

- **Waiting states show progress** (changed 2026-11-13). The first wait is the scanner, not the compute, so the empty Crate mates tab (also For you and Crate mates' latest, through `FindingCrateMates`) counts what is happening rather than spinning: the sync's own count (wishlist, follows, items read; no bar, since Bandcamp gives no total), then a bar of your supporter lists read with an ETA to the first fans, then the fans compared. The ETA (`shared/scanEta.ts`) extends the lists-per-minute of the last 5 minutes to the 100th list, and stays hidden until 30 s of data and while the scanner is paused.
- **The sync stays "syncing" until the scanner is seeded** (`seeding` step, `meSync.ts`). Before, the sync was marked done first, and queuing 1,000 releases took 1–2 s, long enough for a tab to read "nothing queued" and flash "No crate mates yet". `useScanActivity` also holds back until the scanner status is read after the sync ends.

### Profile tabs (Phase 5.5)

Code: `src/content/profile/`. Decided 2026-10-20, tried against `me-fan-page.html` with Bandcamp's real CSS and a stand-in for its tab script. Not yet tried on the live page with Bandcamp's own JS.

- **Your own page** is told apart by `fan_data.is_own_page` in `#pagedata` (`isOwnFanPage`), not by comparing usernames.
- **The tab handle is light DOM**, an `<li class="crater-tab"><a class="tab-title" href="#crate-mates">` appended to Bandcamp's `#grid-tabs`, so Bandcamp's CSS styles it exactly like its own tabs. It's the one exception to "injected UI lives in a shadow root". It has no `data-tab`, and clicks on it stop at the `<li>` (`stopImmediatePropagation`) so Bandcamp's tab switcher never sees them. The tab content renders in a shadow root in a slot right after `.grid-tabs-anchor`, kept at the tab list's width by a ResizeObserver because Bandcamp's grid width steps with the viewport.
- **The hash is the state.** The link sets `#crate-mates` itself (a history entry, so Back works), `hashchange` opens and closes our tabs, and a direct `#crate-mates` link opens it on load. Clicking one of Bandcamp's tabs drops the hash with `replaceState` and hands the `active` class back to the tab that had it, in the capture phase, before Bandcamp's handler runs.
- **While ours is open**, a class on `#grids` hides every `.grid` and `.owner-controls` through one injected `<style>`. Bandcamp's selectors live in `bandcamp/fanPageDom.ts`.
- **% match is Jaccard**, shown as a percentage. The roadmap's columns (overlap, % match, score) and sorts (overlap, Jaccard, score) are the same three numbers. Sorting is one-way, best first; ties keep leaderboard order.
- **A new tab** (For you) is one entry in `PROFILE_TABS` in `ProfileApp.tsx`: an id, a lowercase label and a view component. Views mount when their tab opens, so each opening fetches fresh data.
- **Two tabs, with sub-tabs (changed 2026-10-24).** Four tabs of ours (crate mates, for you, mates' latest, new from follows) wrapped Bandcamp's bar onto two lines and ran into its "not seeing a purchase?" link. Now Bandcamp's bar holds *crate mates* and *for you*; For you holds three sub-tabs, **Picks**, **Crate mates' latest** and **New from follows** (`ForYouHub.tsx`). The sub-tabs are our own small `Tabs` (text size sm, accent underline, left-aligned), so they read as a level below Bandcamp's big centred titles, and Picks' All time / Fresh / Deep cuts stays a boxed `Segmented` switch below them.
- **Each sub-tab keeps its hash:** `#for-you`, `#latest`, `#follows`. A tab spec lists the extra hashes it owns (`routes`); the store tracks the open route and marks the tab that owns it. Old links and the follows notification still land on the right view, and Back steps through sub-tabs.
- **Gap:** the leaderboard doesn't update live while open. Reopen the tab or reload after a recompute.
- **Latest buys (added 2026-10-22):** each crate mate row shows their 6 newest purchases as covers, from `fanMatches.matchTimes` (releases with no known time are skipped, as are ones with no item record). They ride along in `getCrateMates` rather than a separate message: about 400 rows × 6 items, read in one `bulkGet`. Clicking a cover opens one shared player pinned to the bottom of the board (`NowPlaying`); a second click on the same cover, or its stop button, closes it.

### For you (Phase 6)

Code: `src/scoring/forYou.ts` (pure), `src/db/repo/forYou.ts` (gathering), `src/background/recommend/forYou.ts` (running it), `src/content/profile/forYou/` (the `#for-you` tab). Decided 2026-10-20.

- **Crate mates** are the top `settings.topCrateMatesK` (default 30) of the stored leaderboard, ties on fanId. Their `fanMatches` lists are what's counted, so tracks fold into albums and wishlists don't count, as everywhere else. Label-cluster crate mates carry their ×0.3 in their score.
- **Filters** are `scoring/exclusions.ts`, as for Also bought: hidden releases, releases you own or wishlisted as a whole, and albums you own a track of (§3.8).
- **w(i)** uses the shown record's `supporterCount` (the album's, or a track's when only tracks of the album have turned up), else `matchOwners`. It doesn't look for a track's count when the album record exists without one.
- **Pruning:** w(i) ≤ 1, so a candidate's summed crate mate score is its ceiling. Candidates come in falling crate-mate-score order, 200 at a time, and the loop stops once the next ceiling is below the 60th-best score. 60 (twice the 30 shown) leaves room for the diversity rule to move an artist's extras down without leaving rows empty. Candidates with no item record are dropped before ranking, since they can't be shown.
- **Rows** show their place in the list, cover, artist · label, "owned by N of your top crate mates", and the same preview / wishlist / cart / heard / hide buttons as Also bought (one shared `ReleaseRow` in `src/ui/`; §28). Hide drops the row at once and re-fetches, so the next pick moves up.
- **Empty states** reuse the crate mates basis (`no-viewer`, `unsynced`), then "no crate mates yet" (no leaderboard) and "nothing new from your crate mates", both linking to `#crate-mates`. A scanner `ParserError` shows as a notice above the rows, or in place of them when there are none.
- **Scored on request**, each time the tab opens. Nothing pushes updates while it's open.

### Crate mate badge on other fans' profiles (Phase 5.6)

Code: `src/content/fan/`, `getCrateMateStanding` in `background/recommend/crateMateStanding.ts`. Decided 2026-10-20, checked against the fixtures' markup; not yet tried on the live page.

- **Mount:** page kind `fan` (anyone but you). The badge goes at the end of the header's `.name` block, under the `<h1>` (`FAN_PAGE_DOM.name`, which skips the hidden edit-mode copy of the bio), in a shadow root.
- **Whose page:** `parseViewedFanId` reads `fan_data.fan_id` from the `#pagedata` element only, so the tab doesn't parse the whole collection.
- **Lookup:** `getCrateMateStanding { fanId }` finds the fan in the stored board and answers `{ rank, overlap, matchPct }`, or null. The tab never receives the board. `rank` is the position in `getCrateMates`, as everywhere else; `matchPct` is Jaccard × 100.
- **Text:** "your #4 crate mate · 37 in common". The tooltip (a real `<button>` is the trigger, so it takes keyboard focus) gives the rank, the overlap and the % match with its definition.
- **Not on the board shows nothing**, rather than "not in your crate mates yet". The board holds only the top 200, so "not a crate mate" would be wrong for a fan we've scanned who ranks 201st, and a note on every stranger's page is noise. Loading and errors also render nothing (no layout jump); errors are `console.warn`ed.
- **Gap:** the badge looks up once on load. A crate mates recompute while the page is open isn't pushed to it.

## 8. Following tags (planned)

Planned 2026-10-20; data source verified the same day. Roadmap: *Following tags*.

You create your own tags and assign them to the fans, artists and labels you follow. Then you filter your followings by tag. **Tags apply only to followings** (and, since §14, to releases in your wishlist), not to crate mates, supporters or other fans you don't follow.

### Data source (verified 2026-10-20)

- §1 missed it: a fan page's `#pagedata` has `following_bands_data` and `following_fans_data` (`item_count`, `last_token`, `batch_size: 20`), with the first rows in `item_cache.following_bands` / `item_cache.following_fans`. `following_genres_data` exists too; genres are out of scope.
- **The rest pages like the collection:** `POST https://bandcamp.com/api/fancollection/1/following_bands` (or `following_fans`) with `{"fan_id", "older_than_token", "count"}`. The response is `{followeers: [...], more_available, last_token}` (Bandcamp's spelling). Fixtures: `following_bands-p1.json`, `-p2.json`, `following_fans.json`, `following_fans-unknown-fan.json`.
- **Works logged out**, newest follow first. `"9999999999:"` as the token starts from the top. `count: 500` returns 500 rows in one request, so a full list is `ceil(n / 500)` requests.
- **Two lists, two kinds.** Band rows: `band_id`, `name`, `url_hints.subdomain` / `custom_domain`, `image_id` (avatar), `art_id`, `location`, `date_followed`, `token`. Fan rows: `fan_id`, `name`, `trackpipe_url` (the profile URL; username is its path), `image_id`, `location`, `date_followed`, `token`.
- **Nothing marks a label.** Artists and labels are both band accounts, which is how Bandcamp's own sub-tab ("artists & labels") lists them. No `isLabel`.
- `is_following` is from the viewer's side (false logged out). Ignore it.
- An unknown `fan_id` gives `{followeers: [], more_available: false, last_token: null}`, not an error.

### Bandcamp's following tab (captured 2026-10-20)

Fixture: `me-following-tab.html`, the rendered `#following-grid` with artists & labels open after "view all".

- **Routes are paths, not hashes:** `/<username>/following/artists_and_labels` and `/<username>/following/fans`. Bandcamp switches them with `history.pushState`, which a content script can't hook, so we watch the DOM instead.
- **Active state:** `#following-grid` gets `active` when the following tab is open. In `ol#following-tabs`, the open sub-tab's `li[data-tab="following-bands" | "following-fans"]` has `active`, and so does its container (`#following-bands-container` / `#following-fans-container`, `class="grid active"`). A `MutationObserver` on those class attributes tells us which list to show.
- **What we hide:** in each container, `ol.followeer-grid` and `.expand-container` (the "view all N" button and spinner).
- **A card** is `li.followeer` with `.fan-image` (avatar link + `img`), `.fan-username` (link and name) and `.fan-location`, then `button.follow-unfollow` with `data-band-id` + `data-band-name` (bands) or `data-fan-id` + `data-view="following_fans"` (fans). Our cards copy this layout, so they look native.

### Follow and unfollow: Bandcamp's own handler

We never send follow or unfollow requests. Bandcamp's fan-page script (read 2026-10-20) binds one delegated handler, `$("#fan-container").on("click", ".followeer .follow-unfollow", …)`. It reads the button's data attributes and does the request, crumb and retry itself:

- **Bands:** `button#follow-unfollow-band_<band_id>[data-band-id][data-band-name]`. Its handler finds the button **by that id**, then toggles `following` on it.
- **Fans:** `button#follow-unfollow_<fan_id>[data-fan-id][data-view="following_fans"]`. Its handler toggles `following` on the clicked button.
- So any card in this markup, anywhere inside `#fan-container`, gets a working follow button. Clicks go through Bandcamp's code exactly as on its own cards, including the mailing-list prompt after a band follow.
- **Duplicate ids:** Bandcamp's hidden list may hold a button with the same id, and `$("#…")` returns the first in document order. So our list goes **before** Bandcamp's `ol.followeer-grid`.
- **Keeping the DB in step:** a `MutationObserver` on our buttons' `class` sees `following` come and go. An unfollow marks the row `unfollowed` (dimmed, tags kept) so a quick re-follow loses nothing. The next full sync deletes rows still unfollowed, with their tags. A follow clears the mark.
- For the record, the endpoints behind it: `POST /fan_follow_band_cb` (`fan_id`, `band_id`, `action`, `crumb`) and `POST /fan_follow_cb` (`fan_id`, `follow_id`, `action`, `crumb`). An expired crumb returns `{error: "invalid_crumb", crumb}` and the script retries.

### Sync

- Followings are part of your own sync (§4): paced and off the budget. Since 2026-10-23 they run between the wishlist and the collection, so the tab fills in within seconds of a first sync, and each page is saved as it arrives (`putFollowing`, which keeps tags). Only the final `replaceFollowing` deletes, so a list that fails part-way can add followings but never delete any.
- **Always full.** With 500-row batches, even 600 follows is two requests per list, so there's no incremental mode. A full sync is the only way to notice an unfollow made elsewhere, and it deletes those rows.

### Data

- **Kinds:** `'fan' | 'band'`.
- **Schema v5 (additive; `itemKey` and `matchKey` untouched; v4 went to `fans.lastSeenAt`, §9):**
  ```
  following: '[kind+id], kind, *tagIds'
  tags:      '++id, &nameKey'
  ```
  `nameKey` = the trimmed, lowercased name.
  - Tags are stored on the following row. A join table isn't needed, because only followings can be tagged.
  - A row unfollowed on the tab keeps its tags until the next full sync deletes it (see *Follow and unfollow*).
- **Sync must not wipe tags:** `putFollowing` merges by key and keeps the existing `tagIds`. This needs its own test.
- **Deleting a tag:** one transaction deletes the `tags` row and removes its id from every following row, found through the `tagIds` index.
- **Bulk assign:** one message takes many keys and a tag id, and adds or removes it in one transaction.

### Filter

- Default mode is `all` (AND); `any` (OR) is an option.
- OR uses `where('tagIds').anyOf(...)`. AND queries by the first tag, then filters in memory with a pure `matchesTags(assigned, selected, mode)`.
- Kind isn't a filter of ours: Bandcamp's own sub-tabs (artists & labels / fans) pick it.
- A name search sits next to the tag filter.
- Follow lists are small (hundreds of rows), so filtering in memory is fine.

### Planned layout

- `bandcamp/following.ts` (`parseFollowingPage` + zod schema + fixture tests), the pagedata part in the fan page parser, and a request builder in `bandcamp/requests.ts`
- `bandcamp/followCard.ts`: builds a card in Bandcamp's markup from a following row. Like `FAN_PAGE_DOM`, it's the one place that knows that HTML, tested against `me-following-tab.html`.
- `db/repo/tags.ts` and `db/repo/following.ts`
- messages, named like the rest of `shared/messages.ts`: `listTags`, `createTag`, `renameTag`, `deleteTag`, `assignTag` (many keys, add or remove), `listFollowing`, `getFollowTags { kind, id }`, `exportTags`, `importTags`, and `getCrateMateStandings { fanIds }`, a batched `getCrateMateStanding`, so a list of fans is one message
- hooks `useFollowing(tagIds, mode)`, `useTags()`, `useFollowTags(kind, id)`

### UI: Bandcamp's following tab, modified

We change Bandcamp's own **following** tab on your profile instead of adding a tab of ours, and reuse its cards.

- **Why not decorate only Bandcamp's loaded rows:** it renders them 20 at a time, behind "view all N" and scrolling. A tag filter over whatever happens to be loaded would be wrong, and making Bandcamp load all of it is slow and fragile.
- **So we render the whole list in Bandcamp's markup:** inside `#following-grid`, Bandcamp's sub-tab bar (artists & labels / fans / genres) stays. In the artists & labels and fans containers, we hide Bandcamp's `ol.followeer-grid` and `.expand-container` (so its paging never runs), and insert our own `ol.followeer-grid` before them. It holds every following row from the DB as a light-DOM `li.followeer` built by `followCard.ts`. Bandcamp's CSS styles the cards, and its handler runs their follow buttons. The genres sub-tab is untouched. Selectors live in `FAN_PAGE_DOM`.
- **Card details:** the avatar is `https://f4.bcbits.com/img/<image_id, 10 digits>_41.jpg` for fans and bands alike. The link is `trackpipe_url` for fans and the band's subdomain or custom domain for bands.
- **Our additions sit in shadow roots:** the filter bar sits above our list. Each card gets one small host element holding its checkbox, tag chips, "+ tag" and, on fan cards, crate mate rank ("#4 crate mate"). The card itself must stay light DOM, because events from inside a shadow root don't match Bandcamp's `.followeer .follow-unfollow` selector. That's the one exception to "all injected UI in a shadow root". One React root renders into every card's host through portals, not one root per card.
- **Filtering** ~~hides non-matching cards (`hidden`)~~ (changed 2026-10-23) builds cards for the first 120 rows passing the filter, with "Show more" below the list (in its own shadow root) for the next 120. 600 follows meant 1,200 shadow roots up front: 2.1 s → 0.4 s in jsdom. Cards that stay are reused, so focus and button state survive; a card the filter drops is removed and rebuilt from the DB later. The one loss: an unfollow click whose request is still running when you filter its card away isn't marked until the next sync.
- **During a sync** the list reloads when `followed` changes and says "Still syncing your follows" while the sync is on that step (as the wishlist, §14).
- **Bulk tagging:** each card has a checkbox. With any checked, a bar shows "N selected · Tag… · Clear".
- **Tag colours** come from a fixed set of design tokens (`--dh-tag-1` … `--dh-tag-8`), picked by tag id, so a rename keeps the colour. No colour picker.
- New `src/ui/` components: `Chip`, `Checkbox`, and `TagPicker` (a wrapped Radix Popover with a combobox, where Enter creates a tag). Its portal goes to the shadow-root container.
- States:
  - loading, including "syncing follows"
  - empty: you follow no one
  - empty: no tags yet
  - empty: the filter matches nothing, with "Clear filters"
  - error (reuse `parserError`)
  - results

### Following tab as built (roadmap step 10)

Code: `src/content/following/`, mounted by `mountProfile`. Built 2026-10-21 and tested on the fixtures (jsdom); not yet tried on the live page with Bandcamp's own JS.

- **Lazy takeover:** a sub-tab's list is taken over the first time it opens, then stays taken over and mounted, so filters and selection survive switching sub-tabs. A `MutationObserver` watches only `#following-grid` and the sub-tab `<li>`s, not the cards.
- **Bandcamp's list comes back** while ours can't stand in for it: the worker is unreachable, or our list is empty and the sync hasn't finished, has failed, or hasn't seen you log in. It's hidden by a class on the sub-tab container and one injected `<style>`, not inline styles.
- **Cards are reused** across refetches and only moved when the order changes, so focus inside a card and Bandcamp's button state survive a tag change. A row unfollowed since the last sync is built without `following` on its button, so it offers "Follow".
- **Unfollow tracking** compares each button's class before its first change in a mutation batch with its class now, so a burst of class edits reports once.
- **Filtering** is in memory over the whole list (`followingFilter.ts`), since `listFollowing` with no tags answers every row. **Bulk actions** act on the checked cards still shown; hidden ones stay checked. The bulk bar floats at the bottom of the window, so it's in reach on a long list.
- **The tag editor** (`TagEditor` and `followTagHandlers` in `src/content/shared/`, renamed from `FollowTagEditor` when §14 shared it) is presentational: callers pass your tags, the account's tag ids and `useTags()`'s mutations. Step 11 reuses it on fan, release and band pages.
- **Parser errors** show as the scanner notices (`NoticeStack`) above the open list. A failed sync shows its message in the empty state.
- DOM tests run under jsdom (`// @vitest-environment jsdom`), on the fan page with its following grid swapped for the rendered one (`tests/followingTabDom.ts`).

### Tags on the account's own page

- On a fan page you follow, next to the crate mate badge, and on an artist's or label's pages (release pages via the publisher's `band_id`, §3.3, and the band's home page), show your tags as chips with "+ tag".
- Shown only when you follow the account, since only followings can be tagged. Not following shows nothing.

### Backup

- **Tags are hand-made and a re-sync can't rebuild them**, so a JSON export/import of tags is part of the feature. The file holds tag names and `[kind, id]` assignments. Import merges by `nameKey` and skips assignments to accounts you no longer follow.

## 9. Popup controls and storage (Phase 7)

Code: `src/popup/`, `src/shared/settings.ts`, `src/background/maintenance.ts`, `scripts/estimate-storage.ts`. Decided 2026-10-20.

### Popup v1

- **Two tabs:** *Status* (your sync, queue progress, today's budget, pause/resume) and *Settings* (pace, caps, crate mates thresholds, Clear all data).
- **Queue progress** is `fansScanned / (fansScanned + fans queued)`, where `fansScanned` counts every fan with a final status. A bar over "everything ever queued" is honest about the backlog and never jumps backwards when a release adds supporters.
- **Pause is yours and sticks:** `paused` in the scanner state (`chrome.storage.local`), so it survives a restart. It wins over back-off and budget in `pauseFor`, since it's the reason that won't clear on its own. The request in flight still finishes. Your own sync isn't paused by it: it's a handful of requests and off the budget (§4).
- **Settings are validated** against `SETTING_LIMITS`, plus `paceMin ≤ paceMax` and `minCollection ≤ maxCollection`. The floor on pace (1 s) and the batch ceiling (500, the largest page seen in §1) aren't negotiable from the UI. `loadSettings` sanitizes what's stored: a missing, mistyped or out-of-range value falls back to its default, and if that leaves a pair out of order, everything resets. Reset removes the stored key. The popup writes `chrome.storage` directly; the worker re-reads settings before every request, so no message is needed.
- **Clear all data** empties every IndexedDB table and the watched-release list, and clears the scanner's errors. It keeps settings, your pause and today's budget: those are about how politely to scan, not what was scanned. `me` goes too, so your collection re-syncs (full) on the next Bandcamp page.
- **Dialog:** `ConfirmDialog` wraps Radix Dialog and portals into the `PortalContainerProvider` container. The popup provides `#root`, so the dialog stays inside `.dh-root`'s base styles; in a shadow root it would be the shadow container.

### Storage estimate

`pnpm storage:estimate` sizes records from real fixtures through the real mappers, serialized as V8 structured clones (Chrome's IndexedDB value format), and adds one entry per index (index key + primary key + ~16 B LevelDB overhead). Compression is ignored, so it leans high.

| Scenario (5k own items, 20k fans) | Ownership rows | Items | Total |
| --- | --- | --- | --- |
| Every fan at the 2,000-item cap | 40M | 4M | **~15 GB** |
| 500 items per fan on average | 10M | 1.5M | **~4 GB** |

- **`ownership` is ~89% of it**, at ~360 B per row: the value (~100 B) plus four entries (primary key and three indexes), each carrying the `[fanId+itemKey]` primary key.
- **Cheapest win, not done yet:** the `ownership.itemKey` index is never queried outside tests, and `ownership.fanId` duplicates the primary key's prefix (`where('[fanId+itemKey]').between([id, Dexie.minKey], [id, Dexie.maxKey])`). Dropping both cuts about 40% of ownership. That's a schema version of its own, measured with `pnpm perf` first.
- No quota problem at these sizes: Chrome lets an origin use a large share of free disk. If the Web Store build ever needs a guarantee, that's the `unlimitedStorage` permission (Phase 8).
- A real-browser check is still worth doing in dogfooding: `navigator.storage.estimate()` from the worker console after a few weeks of use.

### Forgetting long-unseen fans

- **Schema v4** adds `fans.lastSeenAt` (indexed). It's set whenever a supporter list lists the fan (`upsertSupporterFans`) and whenever a scan of theirs ends (`finishFanScan`). The upgrade fills it from `collectionFetchedAt`, or the upgrade time for fans never scanned.
- **Daily cleanup** (`maintenance` alarm, every 24 h): fans with `lastSeenAt` over 30 days ago (`FAN_FORGET_MS`) are deleted with their `ownership` rows, their match-index entries (`refreshFanMatches` drops the list and lowers `matchOwners`), their crate mate rows and any queued fan job. It runs 100 fans per transaction, re-checks `lastSeenAt` inside each one (a fan listed again mid-cleanup stays), and recomputes crate mates when anything went.
- **Who is kept regardless:** you (even if once listed as a supporter) and every fan on either crate mates board (`crateMateFanIds`). Their collections drive Crate mates, For you, Fresh, Crate mates' latest and Also bought's boost, yet nothing bumps `lastSeenAt` unless a release you open lists them again. A fan who drops off both boards ages out normally from the next run. Fans with a scan waiting in the queue are kept too: a seed backlog can take longer than the cutoff to drain (§5), and until it's read a fan holds almost nothing.
- **Why 30 days (changed 2026-11-10, was 180):** heavy scanning grows the database past several GB, and a scan is stale after 30 days anyway (`FAN_FRESH_MS`, §5), so a fan who comes back later needs a re-read whether or not we kept them. Their stale collection would still count in scores until the re-read, which is the one cost; it only applies to fans no release you opened has named in a month. Fans who merely overlap your collection aren't protected: for a heavy collection that's most of the database, and below the boards their buys don't reach a recommendation.
- **Left alone:** `items` (cheap, and still describe releases others own) and old `releaseSupporters` lists that still name forgotten fans. Such a list is over 7 days old, so opening its release re-fetches and replaces it; until then its progress counts those fans as not scanned.


## 10. Full database backup

Code: `src/db/backup.ts`, `src/shared/backupFile.ts`, `src/shared/backupStaging.ts`, `src/background/backupHandlers.ts`, `src/popup/DatabaseBackup.tsx`. Decided 2026-10-21.

- **Why a library:** `pnpm storage:estimate` puts a heavy user at ~4 GB (§9), far too much for one JSON string in the worker. `dexie-export-import` 4.4.1 (published 2026-09-10) streams rows into a Blob, which Chrome keeps on disk. The file is its format: `formatName`, `formatVersion`, `databaseVersion`, every table's rows (typed arrays such as `fanMatches` included). It has no export time; the date is in the filename.
- **Validation:** `backupMetaSchema` (zod) checks the header. Then the file is read end to end without writing anything, counting rows per table against the header, because the library doesn't notice a file cut short. A corrupt or foreign file changes nothing. A backup from a newer schema version is refused with an "update the extension" message. Older ones back to `OLDEST_RESTORABLE_VERSION` (v5) are imported, then their rows are migrated as Dexie's upgrades would have done (`migrateRows` in `db/backup.ts`: before v7 it rebuilds the `fanMatches` lists, which brings both v6's track lists and v7's purchase times, and blanks the lately fields on stored crate mates), inside the write phase so a failure rolls back to the snapshot. Tables added since the file's version (`TABLES_ADDED` in `schema.ts`, e.g. v7's `latelyCrateMates`) may be missing from it. Anything older is refused. A schema bump that changes row shapes must add its step to `migrateRows`.
- **All or nothing by snapshot, not one transaction:** the library only keeps an IndexedDB transaction open across file reads with `FileReaderSync`, which service workers don't have (so `db/backup.ts` also shims `FileReader` with `Blob.arrayBuffer()`). Import therefore runs: read-through (above), then export the current data to `backup-snapshot.json` in OPFS, then clear and write, and on any failure write the snapshot back and delete it. If the snapshot can't be saved (disk full), nothing was touched. If the restore itself fails, the snapshot is kept and the error says the old data couldn't be restored automatically. Chosen over an offscreen document with a dedicated worker, which would add a manifest permission, a second runtime and a Blob-less handoff, for the same guarantee.
- **Rows are overwritten, not added:** an import takes minutes and Bandcamp pages keep writing (the `me` row, items, queue jobs), so a row can land between a table's clear and its rows. `replaceAll` writes with `overwriteValues` (`bulkPut`) so the file's row replaces a stray one instead of failing on its key, and the rollback can't fail that way either.
- **Disk cost:** at the ~4 GB heavy-user size an import briefly holds the staged file, the snapshot and the new database: roughly 3x the database size free, on top of what the old data uses. Short of that, the snapshot step fails cleanly.
- **Scanner pause:** import sets `importing` in the scanner state (reason `import` in `pauseFor`, so your own `paused` flag is never touched), waits for the loop's lock to be released so the request in flight finishes, and for your own sync to settle, then lifts it afterwards however the import ended. The scheduler re-checks the pause after its pace wait. A sync that starts during the import isn't blocked.
- **Handing the file over:** runtime messages are JSON, so a Blob can't travel in one. The popup and worker share the origin-private file system: export stages `backup-export.json` and the popup saves it through a blob URL; import stages `backup-import.json` from the chosen file and the worker reads it. Both are deleted afterwards. Since §19 the exported file (and the snapshot) is gzipped; the staged names keep `.json`, since reading sniffs the content, not the name.
- **What's replaced:** every table, `me` included, exactly as exported. Settings, pause and today's budget stay. After an import the watched-release list and scanner errors are cleared and crate mates are recomputed.
- **Crash recovery:** the import records its phase in `chrome.storage.local` (`import` key): `snapshotting` → `writing` → `cleanup` → cleared. On worker start, before the scanner or any sync runs (the import flag a dead worker left behind holds them off), `recoverInterruptedImport` acts on it: `writing` restores the snapshot and deletes it; `snapshotting` deletes the partial snapshot (old data was never touched); `cleanup` deletes the snapshot (the import had succeeded). No phase but a snapshot present, which is a restore that failed earlier, is only reported, so startup can't loop on it. A failed restore keeps the snapshot. Every branch lifts the import flag, and the outcome shows once in the popup's Full backup row until dismissed.
- **Sync during an import:** `runSync` returns at once while the import flag is set. Skipped, not queued: every trigger (startup, page view, purchase page, Re-sync) goes through `startSync`, and the next one syncs as usual.

## 11. Lately crate mates

Code: `src/scoring/lately.ts` (pure), lately parts of `src/scoring/crateMates.ts`, `src/background/recommend/crateMates.ts` (both boards in one pass), `src/content/profile/crateMates/` (the switch). Decided 2026-10-21.

- **Why:** two fans can share 100 releases they both bought four years ago and little since. The all-time score can't tell that apart from being in step now, because it ignores when anything was bought.
- **Purchase times** come from `ownership.addedAt` (collection pages' `purchased`, or the supporter token's timestamp, §3.7). **Schema v7** stores them in `fanMatches.matchTimes`, parallel to `matchIds`: the newest purchase under each matchKey (buying the album after a track means it's on your mind now), 0 when no row is dated. The upgrade rebuilds `fanMatches` from `ownership` (`rebuildFanMatchLists`, shared with v6). Undated purchases count as old.
- **Fade:** each purchase counts 2^(−age / half-life), with the half-life `latelyHalfLifeMonths` (default 6, a setting). Four years at 6 months is 2⁻⁸.
- **Score** = Σ w(i) × fade(yours) × fade(theirs) × coTiming over shared releases (the same `sharedReleases` as the all-time score, so two different tracks of one album don't count, §7), divided by √(Dₘₑ · (D_them + 20)), where D is a collection's faded size (Σ fade) and 20 is `FAN_SIZE_PRIOR`. It's the all-time score with every purchase weighed by age, so old overlap and an old back catalogue both drop out. The label-cluster factor applies as for `score`.
- **Co-timing:** a release you both bought within 60 days of each other counts up to ×1.5 (same day), falling linearly to ×1 at 60 days. Buying the same thing at the same time is the strongest "same mood" signal. Hype releases everyone buys on day one are already damped by w(i).
- **Too little to go on:** a fan whose faded size is under `latelyMinPurchases` (default 5, a setting) gets no lately score (`null`). Without it, a fan with one recent purchase that you also own would top the board, and a near-zero D would blow up the score. Your own D only needs to be above 0; it's the same for every fan, so it doesn't change the order.
- **Size prior** (added 2026-11-10): a fan who bought little lately still topped the board on one or two shared releases, since their small D made each one count a lot. Adding 20 to D_them fixes that. Tested on a real backup with k = 0, 5, 10, 20 and 40: at 20, fans sharing one release dropped from about #20 to past #130, while the top four stayed the same. At 40, sheer buying volume started to win. A constant, not a setting.
- **Trend:** the same score taken a year ago (`yearAgo`), with only purchases made by then, faded to then. `converging` above ×1.25 of it, `drifting` below 1/1.25, else `steady`; `new` when they had no score a year ago, `quiet` when they have none now. Shown as "↑ closer", "→ steady", "↓ apart", "new", "quiet" on both boards.
- **This year** (`latelyOverlap`): shared releases you both bought within the last 365 days. It's also the bar for the Lately board: a fan needs a lately score **and** at least one such release. Old overlap alone still scores a sliver above 0, which would fill the bottom of the board with noise.
- **A second table, `latelyCrateMates`,** holds the top 200 by lately score from the same recompute pass (one intersect per fan feeds both). The all-time `crateMates` table and everything that reads it (For you, Also bought's crate mate boost, crate mates who own this, profile badges) are unchanged; its rows just carry the lately fields too, for the trend column.
- **Limits:** fans are re-read every 30 days (§5), so a fan's last month of purchases may be missing; the 6-month half-life keeps that from mattering much. The top lately crate mates are re-read weekly (below). Bandcamp Friday sprees aren't capped.
- **For you, Fresh** (`src/scoring/fresh.ts`, decided 2026-10-22): an *All time / Fresh* switch on the For you tab. Fresh takes the top `topCrateMatesK` of `latelyCrateMates` (crate mates with no lately score left out), and each of their purchases from the last 365 days adds lately score × fade(purchase), with the same `fade` and `latelyHalfLifeMonths` as the lately score. Older and undated purchases don't count at all, so Fresh never fills up with back catalogue. Fade ≤ 1, so the summed value is still the ceiling, and scoring, w(i), exclusions (§7's For you filters), pruning and the diversity rule are All time's unchanged. Rows say "bought by N of your lately crate mates · latest 3 days ago" (the newest of those purchases). Empty with no lately crate mates says so and points to All time. No co-timing bonus: it's about you and a crate mate buying the same thing, and Fresh picks are things you haven't bought.

### Re-reading top lately crate mates, and Crate mates' latest

Code: `src/background/scanner/latelyRescan.ts` (selection, pure), `fanLatestStep.ts`, `src/scoring/crateMatesLatest.ts` (feed, pure), `src/background/recommend/crateMatesLatest.ts`, `src/content/profile/latest/`. Decided 2026-10-22.

- **Who and how often:** the top `latelyRescanCrateMates` of the Lately board (default 25, 0 turns it off) are re-read when their last read is `latelyRescanDays` old (default 7). Both are settings with popup controls. Everyone else keeps the 30-day re-scan (§5). The daily maintenance pass (§9) queues what's due, so in practice a crate mate is re-read every 7 to 8 days. A crate mate with any scan already queued is skipped (that scan reads their newest purchases anyway), and so is one without a full read on file (`done` or `partial`).
- **A latest read, not a full re-scan:** a fan job whose cursor starts at the new `latest` stage reads the collection from the top, `collectionBatchSize` items a request, and stops at the first page holding a purchase from before the last read (less a day of overlap, for purchases Bandcamp lists late), or at the end, or at the collection cap. A crate mate who bought fewer than 100 things that week costs one request instead of up to 20. It counts as a fresh read (`collectionFetchedAt`), keeps the fan's status, and adds the purchases it hadn't seen to `scannedItems` and `collectionSize`. No schema bump: the cursor is data, not an index.
- **Failures:** a `{"error": true}` page ends the read and keeps the collection on file, rather than marking a long-read crate mate `private` over one refused page. A dropped latest read leaves the fan as it was, not `error`, so they stay on the boards and the next round tries again.
- **Queue place:** priority `LATELY_RESCAN = 2.5`, between releases you opened (2) and the seed backlog (3): it never delays a page you're looking at, and isn't held up for days behind a large seed backlog. A fraction, so SEED's stored value needn't migrate. Jobs are due from when they were queued, ranked by board place, so the closest crate mate goes first. They go through the same loop as every job, so pace, back-off and the daily budget apply unchanged. Cost: about 25 to 50 requests a week at the defaults, well under 1% of one day's budget.
- **Crate mates' latest** is a fourth profile tab (`#latest`), next to Crate mates and For you. It lists releases bought in the last 60 days (`LATEST_WINDOW_DAYS`) by your top `topCrateMatesK` lately crate mates, then the top `topCrateMatesK` all-time crate mates not already in, newest purchase first (a tie goes to the release more crate mates bought), at most 50. Each row names who bought it, lately board first, and when the newest of them did. It reads `fanMatches.matchTimes` (the newest purchase under each matchKey, §11 above), so no new index: owned, wishlisted and hidden releases are left out as in For you (`exclusions`), albums you own a track of are left out (§3.8), and undated purchases never show. While any of those crate mates has a scan waiting, the tab says it's checking them.

## 12. Smarter supporter scanning

Findings checked 2026-10-21 against live bandcamp.com. The scanning half (passes 0–2 below) was built the same day and replaces "scan supporters in page order, each collection in full" (§5) for releases you open. The scoring half ("Scoring and the wait") is tracked separately.

### Why

Opening a release with hundreds of supporters showed unrelated Also-bought rows for minutes:

- Supporters are scanned in page order (newest buyers), not by how much they tell us.
- Each fan is read to the end before the next starts: up to 20 requests (about 45 s at our pace) for a 2,000-item collection. The first handful read are often the biggest omnivores.
- With N = 8 supporters read, an item 2 or 3 of them own easily reaches the lift cap (§6). Nothing in the score says how little it has seen.
- Whole collections count, so someone who bought the release in 2019 adds what they bought in 2026.

### Findings

- **Bandcamp's own "in common" count is on the fan profile page, for a signed-in viewer only.** The server renders it into the header: `<ol class="info-items">` → `<li class="genre-wrapper">Electronic, 8 items in common</li>` (favourite genre, then the count), next to the location `<li>`. It is text only, not in `#pagedata`. Bandcamp's template leaves it out when the count is 0, and it isn't there logged out, so "no line" means 0 only when `identities.fan` is set. Checked on `bandcamp.com/otfx`, a supporter of one of the viewer's releases (fixture `fan-page-in-common.html`).
- **The genre and location are also in `#pagedata`** (`fan_data.fav_genre`, `fan_data.location`), so the parser reads those from JSON and only the count from the header. Logged out, the genre line holds the genre alone ("Alternative" in `fan-page-medium.html`).
- **Bandcamp computes it over both full collections**, which our local overlap can't. It counts differently from our crate mate overlap (one real fan: Bandcamp 21, ours 30, §7), which is fine for ranking.
- **Supporter rows don't carry it, signed in or not.** Signed-in `tralbumcollectors/2/initial` rows have the same fields as logged out. The only client-side `num_items_in_common` in Bandcamp's scripts is on suggested-fan and follower/following cards.
- **A fan page is one request of about 400 KB.** Besides the count it gives `collection_data.item_count` (collection size, unknown to scans until their last page, §3.4), the favourite genre, the location and the 20 newest items (`item_cache.collection`).
- **A date-anchored collection token works.** `collection_items` with `older_than_token: "<unix ts>::a::"` returns purchases made before that time, so one request can read the 100 items around when a fan bought a given release.
- **Collection items carry `genre_id`** (Bandcamp's top-level genre), on every item and for free. We don't store it yet. Fine tags exist only for releases whose page was fetched (§1, `items.tags`).

### As built: rank first, then read

Code: `src/bandcamp/fanProfile.ts`, `src/scoring/supporterRank.ts` (pure), `src/db/repo/supporterRank.ts`, `src/background/scanner/passZero.ts`, `fanJob.ts`, `fanProfileStep.ts`, `fanCollectionStep.ts`, ranks in `priority.ts`.

- **Queue order (schema v8):** jobs carry a `rank`, and the queue runs by `[priority+nextAttemptAt+rank]`, then insertion order. Rank breaks ties *within one place in line*, so a release's fans still run before the next release at that priority (§5); within a release, a lower rank goes first. Release jobs are rank 0, so the whole supporter list is in before any of its fans run. The upgrade (and `migrateRows` for a v7 backup) gives every job rank 0, which keeps the old order exactly. Fan jobs also gain `via` (the release whose list queued them) and a staged cursor.
- **Pass 0:** supporters are queued in page order (rank 1, 2, …). When the release job reads its last supporter page, and whenever you reopen a release whose list is fresh, `rankSupporters` re-ranks its fans that haven't started: Σ w(i) over releases they're known to share with you (their `fanMatches`, which supporter lists of your seeded releases fill before any collection is read), plus **half weight** for other releases from the release's seller or label (`bandId` or `labelId`) that you don't own. The release itself doesn't count. Ties, including "nothing known", keep page order. Fans read in the last 30 days aren't queued at all, so they skip passes 1 and 2 and Also bought uses what we have.
- **Pass 1, one fan page per supporter** (`fanProfileRequest`, `credentials: 'include'`, from the worker only), in pass-0 order. The count, `item_count` and genre are parsed by `parseFanProfile`; `itemCount` and `inCommon` are stored on the fan. Similarity = count / √(yours · theirs), where *yours* is your number of collection matchKeys. **Deviation, how the read is interleaved:** reading all 500 profiles before any collection would take ~19 minutes, so each fan's collection read is placed as soon as their profile is in. It goes **ahead of the profiles still waiting** when its similarity is at least half the best so far among that release's profiled supporters (`readsAhead`), else **behind all of them**; best similarity first either way (`profiledRank`). The first profile with any overlap is therefore read right away, and fans with nothing in common wait until every profile is done.
  - Logged out (no `me`) there's no profile step. A page that comes back logged out keeps the fan's pass-0 rank.
  - A 404 (renamed fan) skips to the collection. A header we can't read throws `ParserError` in the parser, never 0, but the scanner **doesn't drop the fan** for it: the profile only ranks. It counts as a `profile` parser failure and carries on; "Parser broken" shows only after 3 in a row, and the next profile that parses resets the count (§6, Parser broken).
  - **Seed scans skip pass 2** (deviation): seed fans fill crate mates, not a page you're looking at, so there's no quick read. Since 2026-11-04 their profile screens them instead of ranking them (§5, "Screening seed fans"). They still get pass-0 order. If you open the release, `focusRelease` lifts their jobs, but a seed job that has started its full scan carries on as it is.
- **Pass 2, quick read:** one `collection_items` request for 100 items with `older_than_token = "<purchase + 90 days>::a::"`, the purchase being the supporter token's time on their row for the `via` release. The fan gets the new status **`quick`**: Also bought and release progress count them (`collectionRead`), crate mates don't (`collectionFullyRead`, also behind the Crate mates tab's "fans read" count), and `collectionFetchedAt` stays unset, so a fan whose job is lost is queued again later.
  - Read from the top instead when the anchor would be now or later (a purchase in the last 90 days), when there's no known purchase, or when the profile says the whole collection fits (`item_count ≤ 100`). A top read that reaches the end is the full read (`done`); one that doesn't hands its next token to the full scan, so nothing is read twice.
  - The step reports `read`, which re-scores watched releases and sends progress like a finished fan, but doesn't count toward the crate mates recompute.
- **Full scans follow in the same job** (one job per fan, `&[kind+target]`): after the quick read it moves to `max(priority, BACKGROUND)` with rank `FULL_SCAN_RANK + its rank`, so it runs after every quick read and profile of releases at that priority, best match first, and crate mates and For you get the whole collection in the end. An anchored quick read means the full scan re-reads those items from the top: one extra request per fan, against up to 20 saved before the first useful rows.
- **Steps report what changed** (`StepResult`: `continued`, `read`, `finished`), so the scheduler stays one request per run.

Measured by tests, not yet on the live site: `supporterPasses.test.ts` runs passes 1–2 end to end on a fake bandcamp.com, and `releaseJob.test.ts` checks pass 0 puts a fan who owns one of your releases first.

### Original plan

1. **Pass 0, free.** When the supporter list is in (the release job already reads all of it before any fan, §5), rank every supporter by what we already know they own of yours: supporter lists of your seeded releases put rows in their `fanMatches` before their collection is read. Weight by w(i). Bonus for owning other releases from this release's seller or label. Fans read recently skip pass 1 and get their overlap from our own data. With nothing known (logged out, nothing seeded), keep page order. The queue needs a `rank` tie-break within priority, since `nextAttemptAt` is the order today.
2. **Pass 1, one fan page per supporter**, in pass-0 order, signed in (`credentials: 'include'`, unlike release pages, §5). Rank by Bandcamp's count scaled by both collection sizes (count / √(yours · theirs)). Logged out, fall back to pass 0's ranking.
3. **Pass 2, collections, best match first.** The quick read is 100 items anchored a few months after the fan's purchase of this release. Full scans follow at background priority for crate mates and For you. Low-overlap fans can stop at the quick read, which saves most of today's up-to-20-requests-per-fan cost. A quick-read-only fan needs a new status, and crate mates must leave them out until their full scan.

Doing pass 1 for all 500 supporters before showing anything would take about 19 minutes and 500 requests. Pass 0 decides which fan pages go first, and results show early.

### Scoring and the wait

Built 2026-10-21. Code: `src/scoring/alsoBought.ts` (`wilsonLower`, `voteWeight`, `coOwnerVotes`, `isConfident`, `warmup`), `gatherAlsoBought`, `computeAlsoBought`, and `WarmupProgress` in the sidebar.

- **Confidence:** lift's share among supporters is now the Wilson lower bound on votes / N (`CONFIDENCE_Z = 1.645`, one-sided 95%), not the raw share. 3 of 8 (0.375) comes out at 0.16, 30 of 80 at 0.29, 300 of 800 at 0.35. The lift cap (10) and `score = votes × ln(1 + lift) × crateMate boost` are otherwise as in §6. A side effect: in the §6 test data, a staple 8 of 10 supporters own now ranks above a release 4 of them own, since more owners means less shrinkage.
- **Omnivores:** each co-owner's vote is `voteWeight(size) = min(1, √(FULL_VOTE_ITEMS / size))` with `FULL_VOTE_ITEMS = 250`: 1,000 items count 0.5, 2,000 items 0.35, 4,000 items 0.25. Votes replace co in both the share and the score; the reason line still shows the plain owner count. √ rather than 1/size because owning a release by chance grows with collection size, but 1/size would discard most of what a big collector says; it's also the damping the crate mate score and the planned fan-page ranking use. Capped at 1 so votes never exceed co, which keeps co-based pruning valid (`scoreCeiling` is unchanged). Size is `max(fanMatches length, collectionSize ?? scannedItems)` for now; once the scan side stores `item_count` from fan pages, use that.
- **Votes are counted only for candidates being scored**, by binary search in each supporter's sorted list, chunk by chunk. `pnpm perf` median: ~59 ms (with the supporter list stored, so it measures shown co-owned rows).
- **Warm-up:** co-owned rows are held back until `WARMUP_SUPPORTERS = 20` supporters are read (or every listed one, if fewer) **and** `WARMUP_ROWS = 5` of the top rows pass the confidence bar, which is a cautious lift of at least `CONFIDENT_LIFT = 2` (`isConfident`). It also ends once every listed supporter's scan has ended, read or not, so private fans can't hold it forever. "Read" is N, the supporters whose collection has been read; "listed" is the release's stored supporter list, so the warm-up waits for that list before it knows its target.
- **During the warm-up**, `AlsoBoughtResult.warmup` holds `{ read, readTarget, confident, confidentTarget }` and `rows` holds early picks: the co-owned rows scored so far (any release at least 2 read supporters share), then same-artist and same-label picks behind them, for any release.
- **The sidebar's first 10 seconds** (`EARLY_PICKS_AFTER_MS`, changed 2026-10-23): it shows only a loader, "Reading supporters before picking" with a text line such as "3 of 5 strong picks · needs 20 supporters read", over shimmering placeholder rows (`SkeletonRows`, still when the scanner is stopped). Before the supporter list is in, it shows "queued" or "scanner stopped" instead of a bar. After 10 seconds, or at once if the scanner is stopped (nothing would arrive during the wait, and "No recommendations yet" over stored picks is false) or the read target is already met (only strong picks are short, and more reads won't reshuffle the picks much; changed 2026-11-30), it shows the early picks under an "Early picks" heading and the same line, and they update live until the warm-up ends and trusted rows replace them. With no picks yet, the loader stays. Final answers ("no public supporters", "nothing in common") use a plain empty state. After the warm-up, small releases still get fallback picks after the co-owned ones (§6).
- **One progress bar** (changed 2026-10-31): the scan header owns the only bar. The warm-up used to have its own, which disagreed with it: "scanned" counts every finished fan, including private ones, while "read" counts only collections we have, and the warm-up bar also added strong picks to the fill. The warm-up line names the read target only when it stops short of the scan total, since otherwise the header already says it.
- **Re-scores come after every supporter** while fewer than `WARMUP_SUPPORTERS` are scanned, since early picks change most then, and every 5 after that (`rescoreDue`). A re-score takes ~59 ms, so this costs little.
- **Why 10 seconds:** at the default pace that's only 4–6 requests, so early picks are noisy. That's why they're labelled, sit under the progress bar and keep updating, instead of being held back for minutes.
- **To tune:** all five constants. A first scan with a near-empty database has a population close to N, so lift sits near 1 and no row is confident: the warm-up then lasts until every supporter is scanned. Progress updates arrive with re-scores.

### Tags (later)

- Re-rank only, never a candidate source: tag matches alone mean "sounds similar", not "fans also bought".
- First store `genre_id` and apply a mild penalty when it differs from the release's.
- Then fetch release pages for the ~30 shown candidates at low priority and keep their tags. Compare with the release's tags weighted by rarity across local items, so broad genres and place names barely count. Apply as a capped boost like the crate mate boost (about ×1.3) and name the shared tags in the reason line. Cost: about 30 requests per newly opened release, falling as tags accumulate.

### Done before building

- Saved a signed-in fan page as a fixture with personal data scrubbed (`fan-page-in-common.html`) and parsed the count from it. Text with a number in it that isn't the English pattern, or that mentions "common" without a count, throws `ParserError` rather than reading 0.
- **Still unchecked live:** how the line reads for a fan with no favourite genre. The parser accepts "8 items in common" without the genre, and "1 item in common", both covered by synthetic tests; capture a real one when it turns up.

## 13. Release sidebar follows the page design

- **Source:** album, track and band pages carry the artist's colours as JSON in `#custom-design-rules-style`'s `data-design` (`bandcamp/pageDesign.ts`): `body_color`, `text_color`, `secondary_text_color`, `link_color`, plus `bg_color` and others we don't use. Hex without `#`. We theme from `body_color`, the content column the release sits on; `bg_color` is the page around it and can be a tiled image.
- **Mapping** (`ui/theme.ts`, pure): background, text, muted and accent come straight from the design. Borders, hovers and subtle fills are mixes of text into background, so one rule works on light and dark pages. Tag, tooltip and status colours keep `tokens.css`. The tokens go on the shadow host as inline custom properties.
- **Readability guards:** text under 4.5:1 on the background means no theme (default look). Secondary text under 4.5:1 falls back to a text/background mix, and a link under 3:1 to the text colour. A missing or broken `data-design` also means the default look, not a `ParserError`: it's cosmetic.
- **Scope:** the release sidebar only for now. Band-page UI could take the same theme.

## 14. Wishlist tags

Decided and built 2026-10-22. Roadmap: *Wishlist tags*. Code (renamed and generalised by §22): `src/content/itemList/`, `db/repo/itemLists.ts`, `background/itemListHandlers.ts`, `src/content/release/WishlistItemTags.tsx`. Tested on the fixtures (jsdom); not yet tried on the live wishlist tab.

The same tags as §8, on the releases in your wishlist, with the same filter (all / any, plus a search over artist and title), bulk tagging and backup.

### Data

- **One tag pool.** Followings and wishlist items share the `tags` table, so "dub" on an artist and on a release is one tag, with one colour. Deleting a tag takes it off both, in one transaction.
- **Schema v9 (additive):** `itemTags: 'itemKey, *tagIds'`, one `{ itemKey, tagIds }` row per tagged item. Not on `items`, which every scan rewrites, and not on `ownership`, whose wishlist row is overwritten when you buy the item. `TABLES_ADDED` lists it at 9, so a v8 full backup still restores.
- **What's in your wishlist** is your `ownership` rows with `source: 'wishlist'` (§4). `listOwnedItems` (was `listWishlist`) joins them with `items` for the release and `itemTags` for the tags, newest wishlisted first. `getItemTags` answers null for an item that isn't in your wishlist, so a release page you haven't wishlisted shows nothing.
- **Sync keeps tags.** A sync rewriting an item or its ownership row leaves `itemTags` alone. A **full** wishlist sync deletes the tags of items that left the wishlist, removed or bought, like unfollowed accounts losing theirs (§8). A hidden wishlist answers an error and returns early, so it keeps them. Until the next full sync, a bought item's tags just sit unused.
- **Backup:** the tags file is version 2, with an `items` list next to `assignments` in every tag. Version 1 files still import (no items). Import skips items not in your wishlist, as it skips accounts you no longer follow.

### UI: Bandcamp's wishlist tab, modified

- **Why take it over:** like the following tab, Bandcamp renders the wishlist 20 items at a time behind "view all", so a filter over what's loaded would be wrong.
- **Markup:** on your own page, `#wishlist-grid` holds `#wishlist-items` with an empty `ol.collection-grid` and `.expand-container` ("view all N items"); Bandcamp's JS fills the list when the tab opens. `#wishlist-grid` gets `active` while open, like every grid (me-fan-page.html). Selectors live in `FAN_PAGE_DOM`.
- **All ours, in one shadow root.** Following cards had to stay light DOM for Bandcamp's follow handler (§8). Wishlist rows don't need any Bandcamp handler, so the whole list is our own `Card`s in a grid, inside one shadow root placed before Bandcamp's hidden list. No Bandcamp markup is copied, so its delegated handlers on collection items can't misfire on ours. The cost: no heart button to un-wishlist from the list; do that on the release page.
- **Lazy takeover:** the list is taken over the first time the tab opens, then stays mounted, filters and selection included. Bandcamp's own list comes back while ours can't stand in (worker unreachable, or empty and the sync hasn't finished, has failed, or hasn't seen you log in). The same rules as §8, from the shared `syncEmpty.ts`.
- **Grid, like Bandcamp's own:** `CardGrid` of `Card`s, `auto-fill` columns of at least 180px. We first built rows; a grid keeps the wishlist looking like the rest of Bandcamp's fan page.
- **Each card:** big playable cover (our own preview player, one open at a time) with a select box top-left, then the title linking to the release, artist and "added 3 Oct 2026", then the tags and "+ tag". An open preview plays in a player docked at the bottom of the window, like Bandcamp's own list player, with the bulk bar stacked above it in one `Dock`. Filtering re-renders the list rather than hiding cards, since no Bandcamp state lives in them.
- **Shared with the following tab:** `TagEditor`, `FilterControls`, `BulkBar`, the tag-bar CSS, `tagActions.ts` (`followTagHandlers`, `itemTagHandlers`) and the pure `tagFilter.ts`, which works over any rows through key, tags and text accessors.
- **Release pages:** when the release is in your wishlist, the sidebar shows "In your wishlist" with its tags and "+ tag", under the artist's tags (§8). Only the exact item: wishlisting an album doesn't tag its track pages.
- **Gap:** Bandcamp's own wishlist search box (`#wishlist-controls`) is left as it is and searches Bandcamp's list, not ours.
- **During a sync** (changed 2026-10-23): the wishlist is fetched first and saved page by page, so the tab shows what's in as soon as it has anything, with "Still syncing your wishlist: N releases so far" while the sync is on that step. The sync status says which list it's fetching (`activity.step`: wishlist, then following, then collection). While the tab is open it polls the sync status every second and reloads the list only when `wishlisted` changes (`useSyncReload`), so a 2,000-item wishlist reloads about 20 times, once per page. Before, it waited for the whole sync, collection included, which on a big collection took minutes.
- **Big wishlists** (2026-10-23): cards render 120 at a time; "Show more" fires by itself 800px before it scrolls into view and stays as a button for keyboards. Filters and search still run over the whole list. A reload keeps the objects of unchanged items (`reuseUnchanged`), so the memoised cards that didn't change skip rendering. Measured in jsdom with 2,000 items: first render 2.4 s → 0.4 s (58k → 3.5k elements), a reload 0.75 s → 0.07 s.

## 15. Page badges

Decided and built 2026-10-22. Roadmap: *Page badges*. Code: `bandcamp/pageLinks.ts` (+ `pageLinksDom.ts`), `db/repo/pageBadges.ts`, `content/badges/`. Tested on the fixtures (jsdom); not yet tried on live pages, and not at all on Discover or the feed, which have no fixtures (both render in JS, and the feed needs a login).

A quiet pill after release links anywhere on bandcamp.com: **owned**, **wishlist**, **3 crate mates**. Off by default; a toggle under *Pages* in the popup's settings. It's read when a page loads, so turning it on or off applies from the next page.

### Which links

- **A release link** is an `<a href>` whose path is `/album/<slug>` or `/track/<slug>`, on any host: artist subdomains, `bandcamp.com` itself, and custom domains linked from bandcamp.com. A link to a non-Bandcamp site with that path finds nothing in the DB, so it gets no badge.
- **Normalised URL:** `https://<host lowercased>/<album|track>/<slug>`, without query, hash or trailing slash, with relative links resolved against the page. That's the shape of `items.url`, which comes from collection `item_url` and the release page's `data-tralbum.url`.
- **Ids from the page when it has them, so no URL guessing there:** a fan page's `li.collection-item-container` (`data-tralbumtype` + `data-tralbumid`), a band page's `li.music-grid-item` (`data-item-id="album-123"`), and a release page's footer `li.recommended-album` (`data-albumid`). Otherwise the URL is the key.
- **Skipped:** links with no text (cover images: the title link next to them gets the badge), Bandcamp's action links (`?action=buy`, "go to album"), the release's own tracklist (`#track_table`) and any link back to the page you're on. One badge per release per card: a second link to the same release in the same `<li>` is skipped.
- **Not on your own profile.** Every item in your collection would say "owned".
- All of this is in `bandcamp/pageLinks.ts`, with selectors in `pageLinksDom.ts`; fixture tests cover fan, band, album and track pages.

### Lookup

- **One message per batch:** `getPageBadges { links: { url, itemKey }[] }` answers one badge (or null) per link, in order. The content script collects links, de-dupes them, and sends them together; there's never a request per link, and **no Bandcamp request at all**: only the local DB is read.
- **URL → item** was an index read on `items.url` (schema v10). Since v12 (§19) a link's host finds its bands and their items are read by `bandId`, with the same answers. An unknown URL answers null.
- **owned:** your collection has the exact item or its album, or, for an album link, any track of it (§3.8: a track bought means the album counts as yours).
- **wishlist:** the exact item or its album is in your wishlist, and you don't own it.
- **N crate mates:** how many of your top `topCrateMatesK` crate mates (the For you set, §7) own it by matchKey, so a crate mate owning a track of an album counts for the album, as in For you. Read from their `fanMatches` lists with a binary search, so a batch costs K record reads, not a query per link.

### What it says

- `owned` alone when you own it: the crate mate count doesn't matter then.
- Otherwise `wishlist`, `3 crateMates`, or both: `wishlist · 3 crateMates`. Nothing at all when there's nothing to say, so most links stay bare.
- A native `title` gives the long form ("3 of your top 30 crate mates own this"). It isn't focusable: a page of hundreds of links would get hundreds of tab stops.

### Infinite scroll and rendering

- A `MutationObserver` on `document.body` re-runs the scan 300 ms after the last change. Every anchor seen goes in a `WeakSet`, so nothing is looked up or badged twice, and Bandcamp's own DOM isn't marked.
- Each badge is a `<crater-badge>` host inserted right after its link, with a shadow root holding the shared styles, so Bandcamp CSS can't reach in. **One React root** renders every badge through portals into those shadow roots; a page doesn't get a React root per link.
- Colours come from the tokens, with the page theme (§13) on release pages, so a badge on a dark artist page isn't a light pill.
- Errors (worker unreachable, a broken page) are `console.warn`ed and the page simply has no badges.

### Gaps

- **Your data changes aren't pushed.** Wishlisting a release on a page doesn't turn its badge to "wishlist" until the next page load.
- **Links whose stored URL differs** (a release first seen under a custom domain, then linked under its subdomain) aren't found by URL; the id containers above cover the pages that have them.

## 16. Following as a signal

Code: `src/scoring/following.ts` (pure), `src/db/repo/followSignal.ts`, wiring in `src/background/recommend/` (`followSignal.ts`) and `src/background/scanner/` (`passZero.ts`, `fanProfileStep.ts`), reason text in `src/content/shared/followedText.ts`. Decided 2026-10-22.

### What the following sync gives us, and what it doesn't

- **Ours only.** The sync (§8) stores *your* followings: band accounts (artists and labels, not told apart) by `band_id`, and fans by `fan_id`, with names. Unfollowed-on-the-tab rows (`unfollowed`) don't count as follows here.
- **Other fans' followings aren't stored.** The same endpoints work for any `fan_id` logged out (§8), at one request per 500 follows per list, so two requests per fan. Not built: "follows the same artists as you" mostly restates collection overlap (you follow what you buy), and crate mates already measure that with purchases, which are the stronger signal. Two requests for each of the 200 crate mates would be ~400 requests a recompute for a small, redundant nudge.
- **Followed fans aren't crawled either** (yet). Fans you follow are scanned only when a supporter list brings them in, as everyone else. Queueing them at seed priority would cost ≤ 20 requests each once (the 2,000-item cap at batch 100), then the 30-day re-read, and is the cheapest next step if followed fans turn out to be good crate mates. Left for later so this change touches no queue or sync code.

### Signals, and how strong

- **Releases from accounts you follow** (For you, both modes, and Also bought's co-owned rows): a release counts as followed when its selling account (`items.bandId`) or its label (`items.labelId`) is a band you follow. Its score is multiplied by `1 + FOLLOW_BOOST` = **×1.25**, flat. Smaller than the crate mate boost's ×1.5 (§6) on purpose: following an artist says you like them, but you'll also hear about their releases from Bandcamp itself, so these picks carry less discovery. ×1.25 re-orders close calls; it never lifts a release past one with clearly more evidence. Pruning stays exact: every candidate's ceiling is multiplied by the same factor (when you follow anyone), since both ceilings are linear.
  - Same-artist and same-label fallback picks aren't re-ordered; they're already about the release's own seller.
  - Setting `followingBoost` (default on, "Boost releases from accounts you follow"). Off, the boost and its reason text are both gone.
- **Supporters you follow are read first** (§12): pass 0 moves followed fans to the front of a release's supporter order (page order among them), and in pass 1 a followed fan's collection always reads ahead of the profiles still waiting, ranked by similarity like the rest. Costs nothing: it only re-orders requests already planned. No setting: it changes when fans are read, not what's recommended.
- **Fans you follow on the crate mates boards** get a "you follow" badge on their row (both boards). Their score isn't touched: the board is a measurement of overlap, and "your #4 crate mate" is read in badges, sidebars and For you weights. Nudging the score would make every rank partly about who you happen to follow.

### Reason text

- Rows boosted for a follow say so after the usual reason, with the account's name, as Fresh does with " · ": "7 supporters have this so far · you follow Warp", "owned by 5 of your top crate mates · you follow Warp". The name is Bandcamp's name for the account you follow. When both the seller and the label are followed, the seller's name shows.
- **Cost:** one more read per score: the followed bands, then their releases through the `bandId` and `labelId` indexes. Pass 1 reads one `following` row per profile.
- **Not yet checked on real data:** whether ×1.25 feels like a nudge. Tune it with the other weights (Phase 7.3).

## 17. Ignoring compilations

Decided and built 2026-10-22. Roadmap: *Ignoring compilations*. Code: `src/bandcamp/compilation.ts` (detector, pure), `src/scoring/compilations.ts` (pure), `items.compilation` (schema v11, `db/repo/items.ts`), and its uses in `db/repo/crateMates.ts` and `background/recommend/` (crate mates, Also bought, For you). Fixture: `album-page-compilation.html`.

### Why

- **Compilations connect fans who share nothing else.** A label sampler, a Various Artists charity comp or a scene retrospective is bought by fans of every artist on it, and by the label's subscribers. Two fans who both own *Bandcamp Friday Benefit Vol. 3* may have no other release in common.
- **Crate mates suffer most.** Crate mate overlap only counts releases you own (§7), and a comp you own matches everyone who bought it for any of its 20 artists. w(i) only damps the big ones: a niche comp with 60 supporters still weighs about as much as a niche album. The label-cluster flag (§7) catches label subscribers, not a comp's mixed crowd.
- **Recommendations suffer less.** In Also bought, lift already corrects for a comp's base rate (§6), so a comp that ranks high there is one this release's buyers really do buy more, often because the artist is on it. In For you, a comp several crate mates own is a fair pick, though it's there partly for the same reason it shouldn't make them crate mates.

### Detecting one (high precision)

`isCompilation` in `bandcamp/compilation.ts`. Wrongly flagging a normal album would silently drop real overlap, so each rule needs strong evidence, and missing a comp only leaves things as they were before.

1. **Artist is a various-artists placeholder.** After lowercasing, trimming and dropping trailing dots: `various artists`, `various artist`, `various`, `va`, `v.a`, `v/a`, `v-a`, plus the common translations (`varios artistas`, `vários artistas`, `artistes variés`, `artisti vari`, `verschiedene künstler`, `diverse artiesten`, `vv.aa`). The artist must be exactly one of these: "Various Artists" as part of a longer name doesn't count. On collection pages `band_name` is the release's artist line, not the selling account's name: the Jazzman comp in `collection_items-p1.json` has `band_name` "Various Artists", sold from `jazzmanalbums`.
2. **The title starts with a VA prefix:** `VA - Title`, `V/A: Title`, `Various Artists – Title`, optionally after a catalog number in brackets (`[LBL001] VA - Title`). This is how labels selling from their own account often name comps, with the label as the artist. *Changed 2026-10-25:* "Various Artists" anywhere in the title counts too (*Nautilus - Various Artists Compilation Vol.1* by MBM, whose track artists are all null, with the names in the track titles). On a track page the album's title (ld+json `inAlbum.name`) is checked as well, so a track of such a comp is flagged.
3. **Release pages only: at least 3 distinct track artists other than the album artist, on at least half the tracks.** `data-tralbum.trackinfo[].artist` is null on a normal album (all 9 tracks of `album-page.html`) and set per track on a comp (24 different artists on the 24 tracks of `album-page-compilation.html`). A track artist that contains the album artist or is contained in it doesn't count, which keeps "Artist feat. Guest" and split releases whose artist line names everyone out. Titles that say remix, rework, edits, versions or reimagined skip this rule, since remix albums list the remixers per track but are bought by the original artist's fans.

Collection pages carry only the featured track's artist (`tracklists`), and on a comp it's the album artist again ("Various Artists"), so rule 3 can't run there.

**Not used, on purpose:** title words like "compilation" or "sampler" (single-artist sample packs, of which the collection fixtures hold several, and an artist's own "The Compilation" would trip them), and "sold from a label's account" (most label releases are single-artist albums, §3.3).

**Coverage:** rules 1–2 run on every item from every scan. Rule 3 runs on release pages we fetch: every release you open, and every release in your own collection, since seeding fetches each one's page (§5). Crate mate overlap only ever touches releases you own (§7), so the rule that sees the most lands where it matters most. Comps whose artist is a label's name and that only turn up in other fans' collections are missed.

### What ignoring means, per scorer

The `ignoreCompilations` setting (default on, a popup toggle next to the label-cluster one) turns all of this off. Changing it takes effect at the next crate mates recompute and the next score of Also bought or For you.

- **Crate mates, all-time and lately: dropped.** Shared compilations are removed from the shared releases before anything is counted, so they add nothing to the score, the lately score, the overlap, Jaccard, "this year" or the label-cluster test. A fan whose only overlap is comps isn't a crate mate at all. The comp still counts in both collection sizes (√(|M|·|F|)), so a collector of comps is a little diluted, as with any release they don't share with you. Dropping rather than down-weighting because overlap on a comp is evidence about the comp's artist list, not about taste.
- **Also bought: down-weighted ×0.5** (`COMPILATION_FACTOR`) as a candidate. Kept, because a comp with a high lift among this release's buyers is a real association. The release you're looking at being a comp changes nothing for an album page: you chose that page. *Changed 2026-10-25:* which buyers count depends on the page (`scoring/releaseBuyers.ts`), see §6 "Whose buys count". Pruning stays valid, since the factor only lowers scores.
- **For you and Fresh: down-weighted ×0.5** as a candidate, for the same reason. Crate mate scores feeding it are already comp-free.
- **Left alone:** Crate mates' latest (a feed of what crate mates bought, not a ranking), crate mates who own this, same-artist and same-label picks, and pass 0's supporter ranking (§12; it only orders scans).

### Data

- **`items.compilation: boolean`**, set by the parsers (`CollectionItem.compilation` from rules 1–2, `ReleasePageItem.compilation` from all three). Not indexed: scorers look it up for records they already read (your collection for crate mates, the candidates' records for Also bought and For you).
- **Merging:** a release page has the whole picture, so its verdict replaces the stored one. A collection page only sees the name, so it can set the flag but never clear it: `compilation = fromCollection || stored`.
- **A matchKey is a compilation** when a record scoring already reads for it says so. Crate mates: any of your own records under it, album or track. Also bought: the matchKey's own record (`getCompilations`), so an album known only through tracks isn't checked. For you: the record it shows (`getDisplayItems`), which may be a track of the album.
- **Schema v11** adds no index. Its upgrade runs rules 1–2 over every stored item's artist and title, so existing data is flagged at once. Rule 3 fills in as release pages are re-fetched (weekly for your own releases, §5). Importing an older backup does the same in `migrateRows`.

## 18. Deep cuts

Researched 2026-10-21 ([docs/research/deep-cuts.md](research/deep-cuts.md)); scorer, worker and message built 2026-10-22 (Roadmap *Deep cuts* steps 1–3). Code: `src/scoring/deepCuts.ts` (pure), the constants and `nichePenalty` in `src/scoring/weights.ts`, `src/background/recommend/deepCuts.ts`, and the *Deep cuts* option in the For you tab's switch (`src/content/profile/forYou/`), with the cap in the popup's settings.

- **A third mode of For you**, next to *Fresh*: `All / Fresh / Deep cuts`. It reuses For you's crate mates, exclusions, rows and diversity rule. On the bus it's `getForYou { mode: 'deep' }`, answered with the same `ForYouResult`.
- **Score** = `T × t/(t + c) × n^−β`, limited to `n ≤ cap`. T is the sum of the all-time scores of the top-K crate mates who own the release, t is how many own it, and n is Bandcamp's owner count (`supporterCount`), at least t. Defaults: K = 100 (`DEEP_CUT_CRATE_MATES_K`), c = 2 (`DEEP_CUT_AGREEMENT`), β = 0.6 (`DEEP_CUT_BETA`: RP³β's default and Zhou et al.'s tuned value on RateYourMusic data), cap = 15 (underground electronic releases run small). The cap is a user setting, `deepCutMaxSupporters` (5–1000), since what counts as rare depends on the genre. `rankDeepCuts` takes the cap and optional β and c, so the eval (step 5) can grid them.
- **Popularity is always Bandcamp's count, never `matchOwners`.** We scan around your crate mates, so local counts make your own neighbourhood look popular. A release with no Bandcamp count isn't a deep cut.
- **No IUF or BM25:** both need the number of Bandcamp fans, which we don't know. A power law doesn't.
- **Pruning:** `T × t/(t + c)` is a ceiling known before any item lookup (n^−β ≤ 1), so candidates are looked up in falling ceiling order, 200 at a time, and the scan stops once a ceiling is below the 60th-best score. `pnpm perf` (`tests/perf/deepCuts.perf.ts`: 200-crate-mate board of full 2,000-item collections, Bandcamp counts following popularity so the most-shared releases are over the cap): 78k candidates, 4.7k looked up, **median 130 ms** against the 200 ms budget in fake-indexeddb. So no `items.supporterCount` index was added (it would now be schema v12).
- **Compilations** are down-weighted ×0.5 as picks, as in For you (§17). Crate mate scores feeding T are already comp-free.
- **No follow boost** (§16), unlike All and Fresh: a release from an account you follow is one Bandcamp already tells you about, the opposite of a deep cut. Keeping it out also means the pure scorer is the whole score, so the eval measures what ships. Deep-cut rows have `followed: null`.
- **Reason line:** "Only 4 owners on Bandcamp · 3 are your crate mates", "Only 3 owners on Bandcamp, all your crate mates", or with one crate mate "Only 12 owners on Bandcamp · one is your #3 crate mate". `ForYouRow` carries `supporters` and `bestCrateMateRank` (the rank, on the board the mode draws on, of the most alike crate mate owning it) in every mode. In All and Fresh, `supporters` falls back to the owners we've seen when Bandcamp gave no count.
- **Tags, labels and early-adopter signals stay out of v1.** Tags re-rank only (§12). Earliness is a later boost, after a check that early buyers really predict crate mate overlap.
- **Tuning** comes from an offline holdout eval (`pnpm eval <backup.json>`, `tests/eval/`) with niche recall@k as the target metric, not plain recall.
- **First eval, 2026-10-22: defaults kept (β = 0.6, c = 2, cap 50).** One real backup: 2,144 fans, ~895 owned releases, 179 held out per fold. Recall@30 on held-out releases with n ≤ 50, as % (± is the spread across the 5 random folds):

  | Method | Temporal (newest 20%) | Random (5 folds) | Median n of hits (random) |
  | --- | --- | --- | --- |
  | For you | 3.6 | 4.1 ± 1.3 | 91 |
  | For you filtered to n ≤ 50 | 5.4 | 7.3 ± 3.7 | 25 |
  | Deep cuts, defaults | 5.4 | 7.3 ± 4.3 | 25 |
  | Deep cuts, cap 25 (niche n ≤ 25) | 9.1 | 12.6 ± 13.5 | 15 |

  - Deep cuts finds ~1.8× as many held-out rare releases as For you, with hits a quarter as popular. The bar (1.5× and under a fifth of the median n) is met on the temporal split and missed narrowly on the random one, on the median.
  - **The cap does the work so far.** Every β and c at cap 50 lands within the noise, and the plain filter scores the same. With one or two rare hits per fold the eval can't tell them apart. What the formula changes is the list's shape, which recall doesn't see: c = 2 keeps single-crate-mate picks out of the top 100 (0% against 28% at c = 0), and a higher β puts 5-owner records above 45-owner ones.
  - Cap 25 is the only setting that clearly clears the bar, but its spread is as wide as its lead, so the default stays 50. Re-run after much more scanning before moving any default.
  - The eval runs on fake-indexeddb, which scans every index entry on each overwrite or delete. So it loads items into an emptied table and holds out by writing your remaining lists under a fresh fan id per fold, never by deleting rows. A full run takes ~3 minutes.

## 19. Slimmer database, gzipped backups

Decided and built 2026-10-22. Code: `src/db/storage.ts` (row shapes, pure), `src/db/gzip.ts`, `slimToV12` in `src/db/schema.ts`, `src/db/repo/items.ts` and `fanRows.ts`, `tests/golden/`.

### Measured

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

### Changes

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

### Gzip backups

- **Export:** `exportDB`, then `CompressionStream('gzip')`, saved as `crater-backup-YYYY-MM-DD.json.gz`. The OPFS import snapshot (§10) is gzipped the same way.
- **Import:** one `readBackup(blob)` decompresses when the first two bytes are `1f 8b`, whatever the file is called; otherwise it reads plain JSON. The popup's import, snapshot restore, `importRecovery` and `pnpm eval` (`loadBackup`) all go through it.
- **File picker:** accepts `.json`, `.gz` and `application/gzip`.

### Migration (schema v12)

- **One step function, `slimToV12`**, used by both the Dexie upgrade and `migrateRows`, so an older backup is written as-is and then migrated, as now. It rewrites every item (slug and defaults) and builds `bands`. Dexie removes the three dropped indexes itself. **Ownership rows aren't rewritten** (changed 2026-10-22, below): old rows keep `source: 'collection'`, which reads accept, and rows written from v12 on leave it out, so that part of the saving arrives as fans are re-scanned.
- **The worker is kept alive while the database opens** (`keepAliveWhile` in `background/keepAlive.ts`), and during backup import and export. Chrome stops an MV3 worker ~30 s after its last extension event or API call, and IndexedDB work doesn't count, so the worker calls `chrome.runtime.getPlatformInfo()` every 20 s until the open finishes. Why: the first real upgrade (446 MB database, 2026-10-22) rewrote items and 1.3M ownership rows in one transaction, took minutes, and was cut off and rolled back on every wake-up, leaving the extension unable to open its database. The data was intact (an aborted upgrade rolls back), and the way back was a backup converted to the v12 shape offline, which imports without migrating. fake-indexeddb has no worker lifetime, so no test could have caught it. `keepAlive.test.ts` now checks the pinging itself.
- **Reads accept both shapes.** A row without `source` is collection. An item with `url` and no `slug` is still read correctly, so the rows written before the migration step runs are never misread.
- **The eval's fast path** (`loadBackup`, v7 and later) can't run `modify` over 10⁵ rows in fake-indexeddb. It runs the same pure per-item transform into an emptied `items` table instead, and leaves ownership rows as they are, which reads accept.
- **Real-world cost:** a one-time rewrite of ~540k items inside the upgrade transaction, with the worker kept alive. If it's killed anyway, the transaction rolls back and the upgrade runs again on the next start.

### Proving results stay identical

- **Golden outputs, recorded before any code changes.** A test builds a small synthetic database through the real write paths: your sync, supporter lists, quick, full and latest reads, release pages, and a forgotten fan. It records every output to a golden file:
  - Also bought: co-owned rows, fallback picks and warm-up.
  - Crate mates who own this, and both crate mate boards.
  - For you: All, Fresh and Deep cuts.
  - Crate mates' latest.
  - Page badges by id and by URL, including a custom domain.
  - The wishlist.
  - Pass-0 ranks.

  It also saves that database as a v11 backup fixture.
- **Three routes must reproduce the golden file exactly:** the same writes on the new code, the v11 fixture upgraded by Dexie, and the v11 fixture imported through `migrateRows`.
- **Perf:** `pnpm perf` medians, before and after, on the same seeds:

  | Check | Budget | Before | After |
  | --- | --- | --- | --- |
  | Also bought re-score | 200 ms | 59 ms | 61 ms |
  | Deep cuts | 200 ms | 132 ms | 132 ms |
  | For you, All (new check) | 200 ms | 107 ms | 107 ms |
  | Crate mates recompute, 200 full collections (new check) | 2 s | 513 ms | 482 ms |

  The before figures for the two new checks come from running them on the code before the change.

### As built

- **URLs are rebuilt only where they're shown.** Rebuilding a URL means reading the item's band, and doing that for every scoring chunk made For you and Deep cuts ~50% slower. So there are two kinds of read:
  - Readers that never show a URL get `ItemFields` (an `ItemRecord` without `url`) and touch no bands: crate mates, pass 0, the follow boost, Also bought's release and seller items, and the scoring chunks of For you and Deep cuts (`getShownFields`).
  - `getDisplayItems` reads the bands for the rows actually shown. It picks the same record as `getShownFields`.
- **Single-value index reads use `equals`, not `anyOf`.** fake-indexeddb scans the whole index for `anyOf`, which made the crate mates recompute's label catalogs ten times slower.
- **`ItemRecord` lost `fetchedAt`**, and the item writers lost their `now` argument.
- **Results:** all three routes (fresh writes, Dexie upgrade, backup import) and a gzipped export and import reproduce the golden outputs exactly. The real backup in the v12 shape is 275 MB of JSON and **77.6 MB gzipped**, down from 377 MB. Gzipping the old JSON alone would give 87 MB, so most of the file-size win comes from gzip. The slimming pays off on disk instead: ~494 → ~332 MB in the headless-Chrome measurement above.

## 20. Crate mates

Decided and built 2026-10-22. Code: `TABLES_RENAMED` and v13 in `src/db/schema.ts`, `src/db/renameTables.ts`, `RENAMED_SETTINGS` in `src/shared/settings.ts`.

- **The name.** The fan leaderboard was called *Taste twins*, the name of another Bandcamp extension. It is now *Crate mates*, in the UI, the docs and the code (`crateMate…`). The profile tab's hash is `#crate-mates`.
- **Stored names follow.** Schema v13 creates `crateMates` and `latelyCrateMates`, copies the rows of the old `twins` and `latelyTwins` tables and drops them in the same upgrade (Dexie deletes removed tables after the upgrade runs). Older versions in the schema keep the names they shipped with.
- **Older backups.** A backup made before v13 names the old tables, and dexie-export-import can't import a table the database doesn't have. Importing (and restoring a snapshot) first streams the JSON through `renameTables`, which rewrites only the two places the format names a table: `{"name":…,"schema":` in the header and `{"tableName":…,"inbound":` before each table's rows. Row values can't match, since quotes inside strings are escaped. The v11 golden backup still has the old names, so the golden tests cover both the upgrade and the import.
- **Settings.** `topTwinsK` and `latelyRescanTwins` became `topCrateMatesK` and `latelyRescanCrateMates`. Saved values under the old keys are read as the new ones, and the next save writes only the new keys.

## 21. Tag on follow and wishlist

Decided and built 2026-10-23. Roadmap: *Tag on follow and wishlist*. Code: `bandcamp/pageActions.ts` (+ `pageActionsDom.ts`), `hooks/useTagPrompt.ts`, `hooks/useRecordFollow.ts`, `content/shared/TagPrompt.tsx`, `content/release/ReleaseTagPrompts.tsx`. Tested on a fixture of the controls as Bandcamp's JS renders them (jsdom, logged out); not yet tried logged in on live pages.

Before this, tags on a new follow or heart only showed after the next sync (§8, §14), so the moment you'd most want to tag it passed.

### Which controls

- **The heart** on album and track pages: `li#collect-item`, server-rendered as `#collect-item-placeholder` and filled in by Bandcamp's JS. Its `collectItem` / `uncollectItem` swap `wishlist` ↔ `wishlisted` **before** the request, and swap back if it fails. A revert reads as an un-heart, which undoes our mark. Neither class (owned: `purchased`) means nothing.
- **Follow** on band, release and fan pages: `#following-actions button.follow-unfollow`. `following` is on while you follow. After a band follow, Bandcamp may re-render it as a "Subscribed!" button (mailing list, class `subscribed`, no id), which counts as following. The server-rendered placeholder has no id and is ignored, so Bandcamp's first render isn't read as a follow.
- On release pages, Follow is the selling account (`bandId`), the same account whose tags the sidebar shows.
- **We send no follow or wishlist requests**, as in §8: Bandcamp's handler does. We watch class changes.

### Watching

- One `MutationObserver` per control on `document.body` (subtree, child list, `class` only). Neither element lives for the whole page (the heart appears after load, the follow button is re-rendered), so watching the element itself would miss changes.
- A change counts only between two known states. Unknown (not rendered, owned) keeps the last known state.

### Saving

- **Follow:** `markFollowed` adds the account with the details on the page (name, URL, location; no avatar) and no tags. A row we already have keeps what the sync wrote and its tags; only the unfollowed mark is cleared. **Unfollow** reuses `setUnfollowed`, so a quick re-follow keeps the tags, and the next full sync deletes the row (§8).
- **Heart:** `markWishlisted` writes your wishlist `ownership` row (dated now) and refreshes your match index. An item you own stays owned; one already wishlisted keeps its date. It answers false before Crater knows who you are, and then nothing opens. **Un-heart** deletes the wishlist row but keeps `itemTags`, so a quick re-add keeps the tags; the next full sync drops them (§14).
- The release itself is in `items` already: opening its page saved it (`releaseOpened`).
- After either, the page's hooks refetch, so the inline tag editor shows at once.

### The picker

- After a heart, the usual tag picker opens **next to Bandcamp's button**, titled "Tag <name>", with the input focused. Escape or a click outside closes it. An un-heart closes it.
- It's `AnchoredTagPicker`: the same combobox as "+ tag", anchored to the page's element through Radix's `virtualRef` and portalled into our shadow root.
- It opens only once your tags and the saved heart have loaded; until then, and on errors (logged), nothing shows. The inline editor carries the error and empty states.
- On release pages the prompts mount in a shadow root of their own, since the sidebar renders nothing inside while collapsed.
- **No picker on Follow** (changed 2026-10-23). After a band follow Bandcamp often opens its mailing-list dialog, which takes focus and closed our picker. Waiting until nothing covered the button didn't hold up live, so a follow is only saved: the page's own tag line ("You follow …" and "+ tag") shows at once, and you tag from there.
- **Setting:** *Ask for tags when you wishlist*, under *On Bandcamp pages*, on by default. Off, the heart is still saved; only the picker stays shut.

### Hearts on someone else's profile

Added 2026-10-31. Code: `bandcamp/fanItemCard.ts`, `hooks/useFanCardWishlistChange.ts`, `hooks/useFanCardTagPrompt.ts`, `background/releaseFromCard.ts`. Tested on the signed-in fixture `fan-page-in-common.html`; the class changes are read from Bandcamp's `Fanpage.collectItem` / `uncollectItem`, not yet tried logged in on a live page.

- **The control:** each item card in a fan's collection and wishlist grids has its own `.collection-item-actions`, and Bandcamp swaps `wishlist` ↔ `wishlisted` on it, as on the release page's heart. Your own profile has neither class and is never watched.
- **Watching differs from the release page:** there are many cards and they arrive as you page, so reading one element's state doesn't work. One observer reads the old class of each changed card (`attributeOldValue`), so a newly rendered card is never a change. Bandcamp's add and remove are two class writes; only a card's first old value in a batch counts.
- **Saving differs too:** the release may not be in `items`, because no page of it was opened. `markCardWishlisted` adds a row from the card. A card doesn't carry the album of a track, and links to the album, so an unknown release gets its `albumKey` and URL from `tralbum_details`. If that fails, the heart is saved as a standalone release and the next sync corrects it.
- **The picker anchors to the card**, not the control, which Bandcamp may hide when the pointer leaves the card. One picker is open at a time; a heart on another card replaces it.

## 22. Hide, heard and play-through

Decided and built 2026-10-24. Roadmap: *Hide, heard and play-through*. Code: `scoring/exclusions.ts`, `db/repo/hidden.ts`, `heard.ts`, `sellers.ts`, `background/hideHeardHandlers.ts`, `background/recommend/hideScopes.ts`, `shared/heard.ts`, `shared/playQueue.ts`, `hooks/useListPlayer.ts`, `useBandcampPlays.ts`, `rowActions.ts`, `src/ui/Menu`, `HeardBadge`, `PlayQueueBar`, `popup/HiddenList.tsx`. Tested on synthetic data and the fixtures (jsdom); not yet tried live.

### Hide and heard stay apart

- **Hide is a verdict, heard a state.** A hide takes a release, an artist or a label out of every recommender for good, until unhidden in the popup. Heard only marks a release you've listened to: it stays in with a badge and a dimmed cover, unless that list's *Hide heard* is on.
- **Hide wins.** A hidden release never shows, heard or not. Unhiding leaves its heard mark as it was.
- **Both filter in the worker, before the list is cut to length**, so *Hide heard* still returns a full list. `exclusions(mine, hidden, { release, heard })` takes the heard set only when the request asks (`getForYou { mode, hideHeard }`, likewise `getAlsoBought`, `getCrateMatesLatest` and `getStackPicks`). Stack picks pushed to tabs keep heard releases in, so while a stack's *Hide heard* is on the tab asks again on each push, as Also bought does; the switch (`hideHeard.stacks`) is shared by all stacks.
- **Heard is not a scoring signal.** "Heard but never wishlisted" might be a soft negative later, only if the eval shows it helps.

### Storage (schema v14)

- **`hides: '[kind+key]'`** replaces `hidden`. Releases are keyed by matchKey, artists and labels by their band account id, with the name they had when hidden, for the Hidden list. Dexie can't change a primary key in place, so v14 copies `hidden` into `hides` and drops it, like the v13 rename (§20).
- **Older backups.** `TABLES_RENAMED` maps `hidden` to `hides` as of v14, and `replaceAll` reshapes those rows as it imports them (`upgradeHide`, the same function the Dexie upgrade uses). `migrateRows` runs after writing, which is too late: an old row has no `[kind+key]`, so it can't be written at all. Import accepts the changed primary key the file names. The v11 golden backup has a hidden release, so the golden tests cover both the upgrade and the import.
- **`heard: 'matchKey'`**: `{ matchKey, heardAt, source }`, source `preview`, `bandcamp` or `manual`. A track of an album marks the album, from its stored record or, for previews, from the page (`current.album_id`). Marking again keeps the first time and source. Added in v14 (`TABLES_ADDED`), so older backups restore without it.
- **`heardTracks: 'matchKey'`** (v24): `{ matchKey, trackKeys, trackCount }`, the tracks heard so far of a release not yet heard in full. Dropped once the release is heard, or when it's unmarked. Track keys are `t<id>`, or `#<index>` where the page names no id.
- Clear data and the full backup include both. Nothing is pruned: a hide or heard row is ~50 bytes.

### Artists and labels

- **The menu:** *This release*, *Everything by &lt;artist&gt;*, *Everything on &lt;label&gt;*, each only where the account is known (`hideScopes`, pure):
  - With a `labelId` the release is sold from the artist's own account (§1, §3.3), so `bandId` is the artist and `labelId` the label.
  - Without one, the seller is the artist's account unless its stored items name other artists (compilations aside). Then it's a label's own account: there's no artist option, since hiding "everything by" that account would hide the whole label, and the label option names its host (`hyperdub`), since its name isn't known.
  - That check reads at most 25 items per seller (`multiArtistSellers`). Reading whole catalogs took Also bought's re-score from 62 to 217 ms in `pnpm perf`; with the sample it's 67 ms.
- **The check is per item, not ids:** an artist or label hide must catch releases scanned after it, so `exclusions` returns `allows(item)` beside the ids. A hidden artist matches `bandId`; a hidden label matches `labelId` or `bandId`, since a label sells either way.
  - For you and Deep cuts check the record they already read per chunk. Crate mates' latest checks the shown records, and now reads more until its 50 rows are full.
  - Also bought's co-owned scoring reads no records, so it reads the chunk's (`getShownFields`) only when an artist or label is hidden (`checksSellers`). Its same-artist and same-label picks are filtered too.
- **Gap:** a label account whose first 25 stored items are one artist is offered as that artist. Hiding it hides the label's account.

### When a play counts as heard

- **Every track, 30 seconds each** (changed 2026-12-01: before, 30 s summed over any tracks marked the whole release, so one track of an EP or a compilation greyed it out). A track counts after 30 s of listening to it, or when it ends after at least half of it was heard, for short tracks. Seeks don't count: a step between time updates over 2 s, or after a pause or `seeking`, is skipped. A manual mark still marks the release at once.
- **Across listens:** heard tracks are kept (`heardTracks`), so tracks 1–2 today and 3–4 tomorrow add up, from either player. The count is the release's streamable tracks.
- **A track page of an album** lists only its own track, so it records the track but can't finish the album until a listen on the album itself gives the count (`trackCount: null`).
- Marks made before this change stay.
- **Why 30 s per track:** it's the threshold streaming services count a play at, long enough that a mis-click or a quick skim doesn't count, short enough that sampling a release does. A 10-second preview proves little either way, which is why heard is a state and not a verdict.
- **Our preview player** (`usePreviewPlayer`) sends `markTrackHeard` itself, so every preview counts, wishlist cards included; lists flag the row once the worker says the release is heard.
- **Bandcamp's player** on release pages: `useBandcampPlays` listens on `document` in the capture phase, since media events don't bubble. It tells tracks apart by the stream URL's path (its query is a token that changes), matched against the page's `data-tralbum`. A track it can't match isn't counted, rather than risk marking the release too soon. Our own preview's audio element isn't in the page and our shadow roots' events aren't composed, so only Bandcamp's player reaches it. Mounted with the tag prompts, which never collapse.
- **Gap, untested live:** if Bandcamp's player keeps its `<audio>` out of the document, no events reach us. Then we'd need a main-world script hooking `HTMLMediaElement.prototype.play`. Checked on an album page 2026-10-31: its `<audio>` elements are children of `body`, so this doesn't apply there. Fan and discover pages are unchecked.
- **One thing playing at a time (added 2026-10-31):** when a preview starts or resumes, `usePreviewPlayer` pauses every `<audio>` in the page (`bandcamp/pagePlayer.ts`). Bandcamp's play button follows the `pause` event, checked live, so its UI stays right. The other way round, a `play` event from the page pauses the preview, which stays open and resumes from its Play button.

### Play through a list

- **One player per list** (`useListPlayer`): the pure queue (`shared/playQueue.ts`) over the visible rows, and one `usePreviewPlayer` whose URL is the current row's. A cover starts the queue at that row; a release's last track ending moves on to the next row, and the last row stops it. *Play all* starts at the top.
- **The list changing under it** (a hide, a reload, *Hide heard*): the same release keeps playing if it's still there, else the next row that is. *Changed 2026-11-03:* a reload that leaves out the playing release (it was just marked heard and *Hide heard* is on, or it fell out of the re-score) keeps its row in place until something else plays (`withHeld`). Without this, the 30 s heard mark skipped every release mid-play. Only a hide that covers it moves on.
- **Where the player shows (added 2026-11-04):** on profile tabs (Picks, Crate mates' latest, New from follows, like Crate mates and the collection) in one `NowPlaying` in a `Dock` at the bottom of the window, so it stays in reach down a long list and every profile tab plays in the same place. Only the release sidebar's narrow *Also bought* list opens it under the playing row. `NowPlaying` has one layout, always in a `Dock`.
- **Keys while playing:** K play / pause, N next, P previous, Esc stop, on `document`, left alone while typing or with a modifier held. Space stays Bandcamp's.
- **Autoplay:** moving on starts the next release without a click. Chrome allows it because the page has had a user gesture (the first play).
- Lists: For you (every mode), Also bought, Crate mates' latest and, since the merge, New from your follows (§23). The wishlist and collection grids don't mark heard releases (§24, "Heard on cards").

### UI

- **`Menu`** wraps Radix's dropdown and portals into the shadow root, like `Tooltip`. Arrow keys move, Enter picks, Escape closes and refocuses the trigger.
- *Hide heard* is a checkbox in each list's toolbar, kept per list in `chrome.storage.local` and shown in every state. An empty list with it on says so and offers *Show heard releases*.
- Rows: a heard button (`aria-pressed`) next to the hide menu, and `HeardBadge` under the meta lines.
- **Popup:** a *Hidden* tab lists every hide, newest first, release names looked up from `items`, with Unhide.
- **Also bought's pushed re-scores** keep heard releases in. With *Hide heard* on, the sidebar asks again instead of showing the push.

## 23. New from your follows, and notifications

Recon 2026-10-24, logged out, with curl against live bandcamp.com. Built the same day. Code: `src/bandcamp/discography.ts` (parser), `src/db/repo/bandReleases.ts` and `followsDigest.ts`, `src/background/scanner/followReleases*.ts`, `src/scoring/followsDigest.ts` (pure), `src/background/follows/` (digest, visits, notifications, handlers), `src/content/profile/follows/`. Roadmap: *New from your follows*.

### Data source: the mobile API, not `/music` or the fan feed

Three candidates were tried:

- **(a) The band's `/music` page** (`band-page.html`): its grid has every release (16 rendered `li.music-grid-item[data-item-id]`, the rest in `ol#music-grid[data-client-items]`, 28 in all for Floating Points), with `page_url` and art. But it has **no release dates**, so only "first seen" could order it. It also lives on the band's own host: a band with a custom domain **301s** `<sub>.bandcamp.com/music` to it (`pearsonsound` → `music.pearsonsound.com`), which the worker has no host permission for, so the fetch fails as a network error and would pause the whole queue (§5). And a band with one release 303s `/music` to that release.
- **(b) The logged-in fan feed** (`POST /fan_dash_feed_updates`): logged out it answers `oops`. It needs your session, mixes in followed fans' purchases, and the built-in browser had no Bandcamp login to check it with, so nothing about it is confirmed. Not used.
- **(c) The mobile app's public API (chosen).** On `bandcamp.com`, logged out, JSON:
  ```
  POST https://bandcamp.com/api/mobile/24/band_details  {"band_id": 2009518365}
  → {id, name, bandcamp_url, discography: [{item_id, item_type, title, artist_name, band_name, band_id, art_id, release_date: "28 Aug 2026 00:00:00 GMT", is_purchasable}], ...}
  POST https://bandcamp.com/api/mobile/24/tralbum_details  {"band_id", "tralbum_type": "a"|"t", "tralbum_id"}
  → {id, type, bandcamp_url, album_id, release_date: <unix s>, is_preorder, label, ...}
  ```
  `band_details` lists the account's **whole discography with release dates** (28 for Floating Points, 127 for the Peacefrog label). For a label, entries sold from its artists' own accounts carry the artist's `band_id` and `artist_name`. It has **no release URL**; `tralbum_details` has it (`bandcamp_url`), taking the selling account's `band_id`. Errors are HTTP 200 `{"error": true, "error_message": "..."}` (unknown band, unknown release), so `BandcampApiError`. Fixtures: `band_details.json`, `band_details-label.json`, `band_details-unknown.json`, `tralbum_details.json`, `tralbum_details-track.json`, refreshed by `pnpm fixtures:refresh`.

Chosen because it gives real release dates, one request per account whatever its size, and never leaves `bandcamp.com`, so custom domains just work. The cost: one more request per release whose URL we need, which is only news in the digest's window (below), a handful a week. Risk: it's the mobile app's API, unofficial like every endpoint we use; a shape change is a `ParserError` like any other.

### Storage (schema v15)

```
bandReleases: '[bandId+itemKey], bandId, releasedAt, firstSeenAt'
bandReads:    'bandId'
followMutes:  'bandId'
```

- **`bandReleases`**: one row per followed account and release (a release listed by an artist and their label you both follow has two). It keeps the seller's `band_id`, title, artist line, art, release date, `firstSeenAt`, `baseline`, and once its details are read `url`, `albumKey` (for an album track) and `preorder`. A read deletes rows the discography no longer lists.
- **`baseline`**: set on everything the account's **first** read finds. That's back catalogue, not news, even when it's dated recently: it's how a new follow doesn't flood notifications.
- **`bandReads`**: when each account was last read, so accounts with no releases are still known to be read.
- **`followMutes`**: see *Mute*. Kept when you unfollow, so a re-follow stays muted.
- All three are in backups (`TABLES_ADDED` at 15) and cleared by Clear all data. When the daily pass finds an account with a read but no `following` row (a full sync deleted it), its releases and read are dropped; mutes stay.
- **Your last visit and last notification** are in `chrome.storage.local` (`followsDigest`), not IndexedDB: clearing or importing the data shouldn't make everything new again.

### Scanning

- **Job kind `followReleases`**, target the `band_id`. One request per run, as every job (§5): the first run reads `band_details`; then one run per release that needs details: news (below) in the window with no URL yet, newest first, at most 20 a read so a big label's first read can't flood the queue (the rest follow on later reads). A release whose details answer `{"error": true}` is skipped; the next read drops it.
- **Weekly:** the daily maintenance pass (§9), and every finished sync of your own (which may bring new follows), queue every account you follow (not unfollowed on the tab) whose last read is 7 days old or more, never-read first, then the longest unread. So each account is read every 7 to 8 days.
- **Priority 3.5** (`FOLLOW_RELEASES`): **after the seed backlog** (changed 2026-10-28, v19 moves reads queued at the old 2.75). It first sat at 2.75, ahead of the seed, so a weekly read couldn't wait weeks behind it. But on a first install that meant a request per follow (606 for one user, ~25 minutes) before any of your releases was read, with Crate mates empty all that time. Crate mates are the core of the extension, so they go first. While a big backlog drains, the digest can lag. Opening the follows tab still moves every waiting read up to BACKGROUND, and once the backlog is through, each sync seeds only what it added, so weekly rounds run promptly. A round costs about one request per account plus a few details, e.g. ~250 requests a week for 200 follows, about 0.4% of a week's budget at the default 10,000 a day. It runs through the same loop, so pace, back-off and the daily budget apply.
- **Opening the tab** queues whatever is due and moves every waiting read up to BACKGROUND (2), behind only the release page you have open.
- First install: the first sync queues every follow, but the round waits behind the seed backlog, unless you open the follows tab.

### What's news, and the order (`scoring/followsDigest.ts`)

- **News time** (`newsAt`): the release date, except when a release was first seen more than 14 days after its date (`LATE_UPLOAD_MS`; reads are weekly, so a new release is seen at most ~8 days late). Then it's an old release newly put up, news from when we saw it. Back catalogue (`baseline`) only counts by its date; without one it's never news. Pre-orders have future dates and sort first.
- **Window**: news of the last 60 days (`DIGEST_WINDOW_DAYS`, as Crate mates' latest).
- **Left out**: accounts you no longer follow, releases whose URL isn't read yet (they show up within the round), and owned, wishlisted and hidden releases through `scoring/exclusions.ts` as it is (its `exclusions(mine, hidden)` match ids; an album track goes by its album).
- **One entry per release**, listing each followed account that has it, the seller first.
- **Order**: newest **day** first (Bandcamp dates are days, and releases bunch on Fridays), then **crate-mate interest**: how many of your top `topCrateMatesK` all-time crate mates own any release in that account's discography (our stored `bandReleases`, matched against their `fanMatches` lists). Then time and title. Interest also shows in the row: "3 of your top crate mates buy from them".

### The tab

- A fifth profile tab, `#follows` ("new from follows"), after Crate mates' latest. Rows reuse `ReleaseRow` (preview, open, hide), with the followed account in the label slot when it isn't the artist ("Michael J. Blood · Peacefrog Records"), and a **Mute** action.
- **"New since your last visit"** splits the list in two. The tab records the visit when it opens (`followsDigestOpened`) and answers with the visit before it; rows first seen after that are new. A new follow's back catalogue only counts if it also came out since then. Once per page load, so switching tabs and back keeps the split. No per-release seen state: the *heard* store from research #2 will replace it after the merge.
- **Filters**: the follow tags (§8) as chips with all/any, and a search over title, artist and account names (the shared `FilterControls`). A release's tags are its accounts' tags.
- **States**: loading; not logged in; following no one (or follows still syncing); the first round under way, with a progress bar of accounts read; nothing new; nothing matching the filters, with "Clear filters"; worker unreachable, with "Try again"; results. While reads are queued the list re-fetches every 10 s and shows "Checked N of M accounts".

### Mute: a set of its own, not a tag

A per-account mute is a separate `followMutes` set rather than a reserved tag or a flag on `following`:

- **Tags are yours to name and mean "show me these"**. A built-in "muted" tag would show up in every tag picker and filter (following tab, wishlist, page tags) and could be renamed or deleted, or be exported and imported with your tags.
- **A flag on `following` would be the sync's to keep**: `putFollowing` merges and `replaceFollowing` deletes rows, so the merge would have to learn one more field, and an unfollow then re-follow would lose it. A set keyed by `band_id` is untouched by the sync.
- Muted accounts' rows stay in the answer, flagged, so muting and unmuting is instant; the tab hides them and lists the muted accounts under "Muted accounts (N)" with Unmute. A release listed by two accounts is only hidden when both are muted.

### Notifications (#10)

- **Setting `followNotifications`**, default off, in the popup's new *New from your follows* section.
- **`notifications` is an optional permission** (`optional_permissions`), asked for when you turn the setting on (Chrome only prompts from a click). A required one would show a new permission warning on update and disable the extension until it's accepted, for a feature that's off by default. Refused, the toggle stays off; revoked later, the popup says so.
- **One grouped notification per round**: when a `followReleases` job ends and none are left queued, the worker builds the digest and announces releases found since the later of your last visit and the last notification, leaving out back catalogue and muted accounts. "5 new releases from your follows", naming the first three in digest order. Nothing new, no notification. Clicking it opens your profile at `#follows`.

### Not checked live yet

- The tab, the toggle and a notification in a real browser (all tested on fixtures and in jsdom).
- `chrome.notifications` after granting the optional permission without a worker restart (the click listener is registered on `permissions.onAdded` too).
- How a big label (hundreds of releases) reads, and whether ~20 details per read is enough for one's first round.

### With hide and heard (merged 2026-10-24)

- **Rows are like every other list's:** `rowControls` gives them the heard mark, the *Hide from recommendations* menu and the list player (play through), and the tab has its own *Hide heard* switch (`hideHeard.follows`). `getFollowsDigest` takes `hideHeard`, filtered in the worker before rows are shown, like the other lists (§22).
- **Hides of artists and labels apply here too.** `buildDigest` takes `exclusions()`'s `ids` and `allows`, and asks `allows` about the release's seller, with the followed account listing it as its label when the two differ (`sellerOf`). So hiding a label you follow takes its releases out of the digest, and of its notifications, without unfollowing or muting it.
- **Hide scopes** come from the same `loadHideScopes` as the other lists, fed with the seller, the listing account as label (named by its follow), and the artist name.
- **Mute stays separate from hide:** mute is per followed account and only about this tab and notifications; hide is about every list.

## 24. Wishlist and collection tools

Decided and built 2026-10-24. Roadmap: *Wishlist and collection tools*. Code: `src/content/itemList/` (the takeover, generalised from §14), `src/shared/csv.ts`, `exportCsv.ts`, `src/scoring/wishlistCrateMates.ts`, `db/repo/itemLists.ts`, `src/popup/CsvExport.tsx`. Tested on the fixtures (jsdom); **not yet tried on the live tabs** with Bandcamp's own JS running.

### One takeover for both tabs

- **Generalised, not copied.** `content/wishlist/` became `content/itemList/`. A `ListConfig` (`lists.ts`: `WISHLIST`, `COLLECTION`) holds what differs: Bandcamp's grid and items selectors, the noun in our text, the sync step and count that say the list is complete. Takeover, lazy opening, `showBandcampList` fallback, `syncEmpty.ts`, grid, card, filter bar, tags and bulk bar are the same code. `listWishlist` became `listItems { source }`, `WishlistItem` became `ListedItem`.
- **The collection tab's DOM differs a little, and `me-fan-page.html` already shows it** (no new fixture; the page is the logged-in capture, and a fresh one would need a login). `#collection-grid` is `active` when the page loads, so the takeover happens at once, not on a click. `#collection-items` holds the first 20 items already rendered in `ol.collection-grid.editable`, then a second, empty `ol.collection-grid`, then `.expand-container`. All are direct children, so the same rule hides them (`FAN_PAGE_DOM.itemsNativeList`, `itemsExpand`), and our slot goes before the first `ol`. Bandcamp's own search box is hidden while ours stands in (see *No sort*).
- **Same fallbacks as the wishlist:** Bandcamp's list comes back while the worker is unreachable or while our list is empty and the sync hasn't finished, failed, or hasn't seen you log in.
- **Big collections:** 120 cards at a time with "Show more", filters over the whole list. A heavy user's collection is thousands of rows over the message bus (about 400 bytes each); not measured on a real account yet.
- **Tags apply to collection items too**, the same pool (§14). Since §33, `getItemTags` answers for owned items as well, so a release page shows their tags.
- **Tags, notes and ratings now survive a purchase.** Before, the wishlist sync dropped the tags of anything that left the wishlist (§14). A full sync now prunes at its end (`pruneItemData`), after both lists: tags and notes of items in neither list go, prices of items off the wishlist go. A bought item keeps its tags and note. A hidden wishlist leaves its rows, so it keeps them as before.

### No sort (removed 2026-10-24)

- A sort menu (added, artist, label, price, crate mates who own it, buy next) shipped and came out the same day: it crowded the toolbar for little use. Cards are newest first, as the worker sends them.
- **Crate mates who own it** stays as a line on wishlist cards and a CSV column: `scoring/wishlistCrateMates.ts` counts how many of your top K crate mates (`topCrateMatesK`, same as For you) hold each wishlist item's matchKey, over their `fanMatches` lists (`getPurchaseLists`). Wishlist only: you own what's in your collection.
- The search also looks in the label. It's the only search on the tab: Bandcamp's own box (`#wishlist-search`, `#collection-search`) only searches its hidden pages, so the takeover hides it too.

### No notes, ratings or prices (removed 2026-10-24)

- Private notes with 1–5 ratings on cards, and wishlist prices read by the sync, shipped and came out the same day. Schema v18 drops their tables (`itemNotes`, `itemPrices`, added in v16). A full backup from v16 or v17 still restores: `TABLES_DROPPED` names the two, and the import skips them unread (`skipTables`).
- **Tags backup file:** written as version 2 again. Version 3 files, which carried a `notes` list, still import; the notes are ignored.
- **Tags survive a purchase**, which came with this work and stays: a full sync prunes at its end (`pruneItemData`), after both lists, so only tags of items in neither list go.

### CSV export

- **Pure serializer** in `shared/csv.ts`: UTF-8 with a byte order mark (so Excel opens accents right), CRLF, RFC 4180 quoting. Text that starts with `=`, `+`, `-`, `@`, tab or carriage return gets a leading apostrophe, so a hostile title can't run as a formula; numbers aren't touched.
- **Row shapes** in `shared/exportCsv.ts`. Wishlist: artist, title, label, URL, added (ISO date), crate mates who own it, tags. Collection: the same without crate mates, with the purchase date. For you: rank, artist, title, label, URL, owned by your top crate mates, owners on Bandcamp, best crate mate rank, newest crate mate purchase, who you follow behind it. Tags are names, joined with "; ".
- **From the popup's Settings tab** ("CSV export"): Wishlist, Collection, For you, with a menu for which For you picks (All time, Fresh, Deep cuts). The popup can't see the profile tab's current mode, so it asks. It reads through the existing `listItems`, `listTags` and `getForYou` messages (no new one) and saves through a blob URL (`hooks/saveFile.ts`, now shared with the two backups). An empty list says so instead of saving an empty file. M3U export from the backlog is still open.

### Heard on cards (merged 2026-10-24)

- **Removed 2026-11-03.** Wishlist and collection cards no longer show `HeardBadge` or a dimmed cover, and `listItems` no longer answers `heard`. A greyed-out card read as "done with this", which is wrong for releases you own or still want to buy.
- A card's preview still marks the release heard in the worker after 30 s, as every preview does, so the recommendation lists see it.

## 25. Filters on recommendation lists (removed)

Built and removed on 2026-10-24. A filter bar (genre, release year, name your price, physical edition, near me) on For you, Also bought and Crate mates' latest, with a "Your place" setting, facts read from collection rows and release pages, and a v17 upgrade that filled in followed bands' locations. It took a row on lists meant for browsing, and filled the parsers and the schema with facts nothing else used.

- v17 stays declared, as released versions must, but no longer fills anything in. Facts already written to `items` (`year`, `nyp`, `physical`) and `bands` (`genre`, `location`) are left as unread fields: rewriting every item would make the upgrade take minutes (§19), and a rescan writes each row afresh.
- If filters come back, start from the commits of that day (`feat(filters)`), and from the notes there on what Bandcamp sends: `band_location` is null logged out, and "name your price" isn't "free".


## 26. Firefox build

Added on 2026-11-02. One codebase, two builds: `pnpm build` (Chrome, `dist/`) and `pnpm build:firefox` (`dist-firefox/`). `src/manifest.ts` differs only in the background entry and the Gecko settings; CRXJS's `browser: 'firefox'` option handles the rest.

- **No polyfill.** Firefox MV3 exposes `chrome.*` with promises for every API Crater uses (`storage.local` and `session`, `alarms`, `runtime`, `tabs`, `permissions`, `notifications`).
- **Event page, not a service worker.** Firefox MV3 has no extension service workers, so the background runs as `background.scripts`. The code doesn't care: it has no DOM access either way.
- **Keep-alive holds.** Tested in Firefox 144 (headless, two throwaway extensions): with no events, the background page is stopped about 30 s after start; with `keepAliveWhile`'s `getPlatformInfo()` ping every 20 s it stayed up for the whole 96 s test. So §19's fix needs no Firefox variant.
- **Minimum version 142.** AMO requires `data_collection_permissions` on new listings, and 142 is the first version (desktop and Android) that reads it. We declare `required: ['none']`.
- **Gecko ID `crater@ninoman`.** AMO ties a listing to it forever, so it must not change after the first upload.
- **Host access can be withdrawn.** Firefox users can take away bandcamp.com access in the add-ons manager, which stops every scan. The popup shows a "No access to Bandcamp" notice with an Allow button when that happens (Chrome's "Site access" setting triggers it too).
- **No Chrome-only query options.** Firefox validates API arguments strictly and rejects a call with a property it doesn't know. `tabs.query({ frozen: false })` (Chrome 132+) failed every scan-progress broadcast, so `broadcastToTabs` now filters `tab.frozen` itself; Firefox tabs don't have the field and are kept.
- **Known `web-ext lint` warnings**, all from dependencies: React's `innerHTML` writes, and zod's `Function('')` probe, which fails under the extension CSP and falls back to non-JIT parsing.

## 27. Ownership packed one record per fan

Decided and built 2026-11-05. Code: `src/db/packedOwnership.ts` (pure), `src/db/repo/ownershipStore.ts` (every ownership read and write), `src/db/repo/ownershipMigration.ts` (the move), `src/background/ownershipMigration.ts` (running it), schema v21.

### Why

A real backup from 2026-11-04 (schema v20) was 1.59 GB of JSON and 413 MB gzipped. `ownership` alone held 9.48M rows, 847 MB of the JSON. Counted the way `pnpm storage:estimate` counts (V8 values, Chrome's key encoding, one entry per index, before LevelDB's compression), those rows cost **1.93 GB**: 752 MB of values and 1.18 GB of primary keys and `matchKey` index entries, because each row carried its own `[fanId+itemKey]` key three times over. Only 12.6k of the 78k fans in that backup were scanned, at 576 items each on average, so the table was on course for several times that size.

§19 change 1 (scanned fans' purchases only in `fanMatches`) was rejected because it was one-way: `fanMatches` holds distinct matchKeys only, so rows couldn't be rebuilt from it. This layout keeps every row, so it is not.

### Layout

- **`fanOwnership: 'fanId'`.** One record per fan: aligned `Float64Array`s of item keys and matchKeys (`keyToNumber`) and dates (ms, NaN when unknown), in itemKey order, the order rows always came in. `wishlistIds` lists the wishlist rows, and is left out when there are none. It's the source of truth.
- **`matchOwnership: 'matchId'`.** Per matchKey, the fans who have it in their collection and through which item, in `[fanId+itemKey]` order: what the `matchKey` index answered. Derived from `fanOwnership` in the same transaction, so it never drifts, like `fanMatches` (§6). Wishlists aren't in it; nothing read them through the index.
- **`fanMatches` and `matchOwners` are unchanged,** so scoring reads exactly what it read before.
- **One module knows the layout.** `repo/ownershipStore.ts` has the reads (`fanRows`, `fanRowsFor`, `matchRows`) and one write, `editFans`: it hands each fan's rows to an edit as a map, stores what changed, and moves their entries in the matchKey lists. Every writer in `repo/ownership.ts` and the forgetting of fans is an edit. Transactions take `ownershipTables(db)`.
- **Measured on the same backup:** `fanOwnership` 234 MB plus `matchOwnership` 216 MB, **450 MB against 1.93 GB**, counted the same way. On-disk sizes after Snappy haven't been measured in Chrome yet. Float64 everywhere keeps every key exact: ids fit in 32 bits today, but the largest seen (4,294,965,647) sits just under the limit, so `Uint32Array` would save another ~40% only by betting on Bandcamp's id range.

### Migration (schema v21)

- **The upgrade only creates the tables** and, when `ownership` has rows, stores `{ phase: 'copy', after: -1 }` in `ownershipMigration` (`startOwnershipMigration`, also run by `migrateRows` for older backups). Rewriting 10⁷ rows inside the upgrade would hold every other database use for minutes (§19).
- **Copy.** `migrateOwnershipStep` copies 20,000 rows' worth of whole fans per transaction, in fanId order, and saves `after`, the last fan copied, in the same transaction. A chunk that would end partway through a fan stops before them, unless they're the only fan in it. It diffs against anything already packed, so a fan copied twice isn't counted twice.
- **Nothing pauses while it runs.** Reads use `ownership` until the copy is done. Writes go to `ownership`, and also to the packed tables for fans up to `after`, so copied fans stay in step and the copy picks up the rest when it gets there. That replaced the earlier idea of pausing the scanner: it's simpler, and scans don't wait for minutes.
- **Clear.** Once every fan is copied the phase becomes `clear` in the same transaction as the last chunk, and reads switch to the packed tables. The old rows are then deleted 20,000 per transaction in key order, from a saved key so deleted entries aren't scanned again. Then the state record goes.
- **The worker runs it** (`kickOwnershipMigration`) on every wake-up, after an interrupted import is put right, with `keepAliveWhile`. A killed worker leaves it at the last saved chunk. A backup import stops it first (it replaces the tables it reads) and starts it again after, so an imported older backup is migrated the same way.
- **The eval** runs the same copy, then empties `ownership` in one `clear()`, since fake-indexeddb can't delete row by row at this size.

### Proving results stay identical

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
- **Run on the real database (2026-11-06, Arc).** The move finished on its own: `ownership` empty, 78,590 fans in `fanOwnership`, state record gone. How long it took wasn't caught, since it was done before anyone watched.

### Disk space comes back days later

The profile folder **grew** from 2.47 to 3.07 GB after the move, and a browser restart didn't change it. Deleting a row in LevelDB only writes a tombstone; the old value stays on disk until a compaction merges the two. Chromium's routine compactions mostly worked on other key ranges, writing back as many bytes as they read. Chromium's IndexedDB code (`backing_store.cc`, `indexed_db_leveldb_operations.cc`) explains it:

- **A full `CompactRange` runs only as a pre-close task**, when the last connection closes (for us, when the idle worker shuts down), at most once per origin every 1–3 days (random), and never in the first 5–60 minutes after the browser starts.
- **Dropping the table instead wouldn't help:** `deleteObjectStore` and `clear()` delete without compacting. Only `deleteDatabase` compacts.

So after updating, a user's storage grows by the size of the new tables (about 0.6–1 GB on this database) and drops below where it started within about 3 days. There's no API to force it, so nothing in the code tries to.

## 28. Wishlist and cart from recommendations

Decided and built 2026-11-11, with requests captured from a signed-in browser. Code: `bandcamp/wishlist.ts`, `bandcamp/cart.ts`, `background/sessionOrigin.ts`, `background/cartStore.ts`, `hooks/useWishlistHearts.ts`, `hooks/useCartLines.ts`, `content/shared/PlayerActions.tsx`.

Every recommendation row (Also bought, For you, Crate mates' latest, New from follows) has a heart and a cart button, and the player has them beside the track title. The row's *Open in a new tab* button is gone: the title links to the release.

### What Bandcamp needs

- **Wishlist:** `POST collect_item_cb` / `uncollect_item_cb`, form-encoded `fan_id`, `item_id`, `item_type` (`album` or `track`), `band_id`, `crumb`. The crumb is per endpoint and session, from the page's `data-crumbs`, and lasts about 30 minutes, so the worker fetches the release page signed in right before each change. A logged-out page has no crumbs: that's `signed-out`.
- **Cart:** `POST cart/cb` with `req=add` (`item_type` `a`/`t`, `item_id`, `unit_price` in the seller's currency, `quantity`, `band_id`, `cart_length`, `sync_num`, a random `local_id`) or `req=del` (`id` of the cart line). No crumb. A stale `sync_num` answers `resync: true` with the cart as it stands and changes nothing, so we retry once with that state, as Bandcamp's own cart script does. A successful add answers the line's `id`. The page's `data-cart` holds `sync_num` and the lines; a release page carries it, a fan page doesn't.
- **Three things a browser page gets for free**, found one failure at a time:
  1. `X-Requested-With: XMLHttpRequest`, or every one of these answers HTTP 400 "oops".
  2. **bandcamp.com, not the artist's subdomain.** From the extension, the subdomain answers "request must use the base domain".
  3. **Bandcamp's Origin.** Chrome stamps extension requests `Origin: chrome-extension://<id>`, which Bandcamp reads as an unknown custom domain. `fetch` can't set Origin, so a declarativeNetRequest session rule (`declarativeNetRequestWithHostAccess`, no new install warning) sets `Origin` and `Referer` to bandcamp.com. It matches only these endpoints (and, since §29, `collection_reorder_cb`), POSTs, and requests from no tab (the worker), so Bandcamp's own pages are untouched.

### Behaviour

- **Optimistic.** A click shows the change at once and puts it back on a refusal or failure; the tooltip says which. Clicks while saving are ignored.
- **Heart.** An add is recorded locally first (`markWishlisted`), so the tag picker opens at once with an item to tag (§21, behind the same `tagPrompt` setting). A failed add takes the record out again; any tags stay for a re-add (§14). A removal is recorded only once Bandcamp confirms it. A row's heart wishlists its matchKey, the album even when the row links to one of its tracks. The player's heart wishlists the playing track, or the release when it has one track.
- **Cart:** the digital release at `minimum_price`, the price for fixed-price releases and the floor of name-your-price ones. A release with no price (free, or name-your-price from 0) opens its page instead, since a free item can't go in the cart. Physical formats need a choice and shipping, so they stay on Bandcamp's page. A row linking to a track of the album wanted reads the album's page for its price. The player's cart, like its heart, takes the playing track, or the release when it has one track; given the album's URL, it reads the track's page from the album's `trackinfo` (`title_link`). A track Bandcamp sells only with its album should have no price, so its page opens (not yet checked on a live page).
- **What's in your cart is left out of every list**, like wishlisted releases (`exclusions`, `inCart`). A track in the cart keeps its album in. Our copy (`cartStore`, session storage) comes from three places: any release or band page you open (its `data-cart`), and our own adds and removals. A fan page has no `data-cart`, so something added on Bandcamp only drops out of the profile tabs after the next release or band page.
- **Hearts and cart buttons start off**, since lists leave out what's in your wishlist and cart. A row you just changed keeps its filled button until the list reloads, then drops out.

### Custom domains

Added 2026-11-25. **Not yet tried on a live account**: built from captured fixtures only. Code: `setWishlistedFromFanPage`, `setInCartFromApi`, `background/sellerOf.ts`.

A release on a custom domain has a page we can't fetch (§5), so neither button reads it. Both POSTs were already on bandcamp.com; only the page's data is replaced, with no new permissions:

- **Seller:** the stored item's `bandId`, or the album's, or that of the item at the row's URL (a track's seller sells its album). With none known, the heart answers `unavailable` ("Open the release on Bandcamp to wishlist it") and the cart button opens the page, as for a free release. Nothing is sent.
- **Heart:** the `collect_item_cb` / `uncollect_item_cb` crumbs from your own fan page, fetched signed in (it carries both, like §29's reorder crumb). Item id and type come from the item key, so no `tralbum_details` call.
- **Cart add:** price from `tralbum_details` for the wanted key: `price`, or no price (open the page) when `free_download` or not `is_purchasable`. `sync_num` and lines from our cart copy (`cartStore`); with none, the request goes out as an empty cart (`sync_num` 1) and Bandcamp's `resync` answer supplies the real one for the single retry. A failed `tralbum_details` read opens the page. **Removal** needs only the cart line from our copy, so sends nothing when we don't have one.
- **Open questions for a live account:** whether a fan page's crumb is accepted for another band's release; whether `price` is the floor of a name-your-price release or its suggested price (every captured response says `is_set_price: false`, even fixed-price ones); whether the add's `unit_price` needs the seller's currency to match `currency`.

## 29. Collection order and drag to reorder

Decided and built 2026-11-13. Code: `bandcamp/collectionReorder.ts`, `db/collectionOrder.ts` (pure), `db/repo/collectionOrder.ts`, `background/syncMe.ts`, `hooks/useCollectionReorder.ts`, `ui/useSortableGrid.ts`, `ui/sortableGrid.ts` (pure), `ui/SortableCardGrid.tsx`, `ui/DragHandle.tsx`, `ui/Toast.tsx`, schema v22. Tested on fixtures and in jsdom; **not yet tried on a live account**.

### Why

Users reported that our collection tab ignored the order they set on Bandcamp. Bandcamp keeps that order on its server, and `collection_items` pages in it (`token` is the sort key). We threw it away by sorting on the purchase date (§24).

### How Bandcamp does it

Read 2026-11-13 from its public scripts (`collection_owner-*.js`, `global_foot2-*.js`) and stylesheet (`collection_owner-*.css`):

- **Only your own main collection** sorts (`ol.collection-grid.editable`, `is_own_collection && is_main_collection`). The wishlist doesn't.
- **jQuery UI sortable:** `handle: ".drag-thumb"`, `tolerance: "pointer"`, `revert: 100`, `opacity: .75`, `placeholder: "placeholder"`, `scrollSensitivity: 100`, `scrollSpeed: 60`. The handle is a 29 px white box with a blue edge in the card's top-right corner, shown on hover. The placeholder is a dark translucent box with a dashed blue outline.
- **Saving:** 3 s after the last drop, `Crumb.ajax` POSTs `/collection_reorder_cb` with `fan_id` and `ids` (jQuery's form encoding: `ids[]` repeated) holding every entry's `data-itemid` (`item_id`) in the new order, plus `crumb`. An expired crumb answers `{error: "invalid_crumb", crumb}` and is retried twice with the new one. Meanwhile "saving collection order…" shows bottom-left and leaving the page asks first.
- **Over 1,000 items** it refuses: "Sorting is not supported on collections over 1000 items."

### What we do

- **The order is stored apart from ownership**, in `collectionOrder` (one record per fan): every entry's `item_id` and release, subscriptions included (release null), so a reorder can send them all back. Packing it into `fanOwnership` (§27) would have changed every fan's record for something only you have.
- **Sync:** a full sync stores the whole order. An incremental sync puts the pages it read on top and keeps the rest (`mergeTopOfOrder`); it also keeps the all-known page it stops at, so a release moved into the top page counts. With no stored order the collection syncs in full, so existing users get one on their next sync. `item_id` is optional in the schema, falling back to `tralbum_id` (the same for albums and tracks), so a change to it can't stop scans.
- **Listing:** `listOwnedItems` sorts the collection by the stored order, with anything it doesn't know yet first, newest first. The wishlist stays newest first.
- **No "open in a new tab" button** on wishlist and collection cards any more (removed 2026-11-13): the handle took its corner, and the title links to the release.
- **Reordering:** each card gets Bandcamp's handle. Drag it, or focus it and press Space, move with the arrow keys (Home/End too), and Space again; Escape puts it back. The list shows the new order at once; 3 s after the last drop the worker reads your fan page signed in for the crumb and posts every entry, the moved releases in their new order and subscriptions in their places (`reorderEntries`). Releases gone from your collection since the last full sync aren't sent. Only on success is the order stored. A failure puts the list back and says why. "Saving collection order…" shows bottom-left meanwhile, and leaving the page asks first.
- **No handles** while a filter or search hides part of the list (a drop's place among hidden releases means nothing), while the first sync is still reading the collection, or over 1,000 items (a note says why). The worker refuses those too.
- **Paging:** the grid renders 120 cards at a time (§24). A drop orders the rendered ones; the rest keep their order after them. Scrolling to the bottom while dragging loads the next page as usual.
- **Our own sortable, not a library.** Adding dnd-kit was blocked in the session that built this, and a small hook could match jQuery UI's feel exactly: cards jump rather than slide, the copy follows the pointer at 75%, and settles in 100 ms. It's split into pure geometry (`sortableGrid.ts`) and the hook.
- **Session Origin rule** (§28) now covers `collection_reorder_cb` too.


## 30. Comeback nudge on the collapsed sidebar

Decided and built 2026-11-16. Code: `content/release/comebackNudgeRule.ts` (pure), `hooks/useSidebarNudgeTimes.ts`, `content/release/ComebackNudge.tsx`, `content/release/ReleaseSidebar.tsx`. Tested on the rule and the callout in jsdom; **not yet tried live**.

### Why

Collapsing the sidebar holds on every release page for good (ROADMAP Phase 4, step 5). Users who closed it early, while picks were weak, never saw that they'd got better.

### What we do

- **No automatic reopen.** Collapsed, the *Crater* tab shows a small callout under it: "12 strong picks for this release. Have a look?" with **Open** and **Not now**.
- **It shows only when all of these hold** (`shouldShowComebackNudge`):
  - the sidebar has been collapsed for at least 3 days;
  - this release's Also bought list is past its warm-up (§12), so the picks are trusted ones, not early ones;
  - there are at least 5 picks (after *Hide heard* and the album-buyers switch, as the list would show them);
  - at least 3 days have passed since the last **Not now**. The gap is fixed, not growing.
- **Open** sets `sidebarOpen` back to true. **Not now** hides the callout and records the time. Ignoring it leaves it on qualifying pages until you choose.
- **Storage:** `sidebarCollapsedAt` and `sidebarLastNudgeAt` in `chrome.storage.local`, next to `sidebarOpen`. Collapsing records `sidebarCollapsedAt`. A sidebar collapsed before this shipped has no time, so the first release page that finds it collapsed stamps it, and its nudge comes 3 days later.
- **"Now" is fixed per page**, so a collapse or Not now on the page you're on keeps the callout hidden there.

## 31. Turning tags off

Decided and built 2026-11-18. Code: `shared/settings.ts` (`tagging`, `asksForTags`), `content/shared/tagging.tsx`, `content/index.tsx`, `content/profile/mountProfile.tsx`, `hooks/useTaggingOn.ts`. Not yet tried on live pages.

- **Setting:** *Tags*, under *On Bandcamp pages*, on by default. *Ask for tags when you wishlist* shows only while it's on.
- **Off hides, never deletes.** Tags, their assignments and the sync's pruning (§14, §24) are untouched, so turning it back on restores everything. Full backups still carry them.
- **What goes:** the tag lines on release, band and fan pages; the tag picker after a heart, anywhere; tag chips on the profile's Follows tab (its search stays); the tag backup in the popup's Data tab.
- **The following, wishlist and collection tabs stay Bandcamp's own.** Without tags, our takeovers (§8, §14, §24) add too little to be worth replacing Bandcamp's lists: full-list search, crate mate rank on follows and drag to reorder (§29) go with them.
- **Read once per page.** Content scripts read the setting when the page loads, like page badges (§15), so a change applies on reload. A heart re-reads it each time. The popup's Data tab follows saves live.
- **Still recorded while off:** follows and hearts are saved as before (§21), so nothing is missing when tags come back.

## 32. Starting previews past the intro

Decided and built 2026-11-28. Code: `shared/settings.ts` (`previewStartPercent`), `popup/settingsSections.ts`, `hooks/usePreviewPlayer.ts` (`skipIntro`), `hooks/useListPlayer.ts`, `content/shared/ReleasePreview.tsx`. Tested in jsdom; not yet tried on live pages.

- **Setting:** *Start tracks at (%)*, under *Previews*, 0 to 90, default 0 (off). Every track a preview plays starts that far in, including the ones it moves on to.
- **Recommendations only.** For you, Crate mates, Follows and Also bought pass `skipIntro`. Your wishlist and collection tabs play from the start: that's music you already chose, and you may want to hear it all.
- **Read per release.** The player reads the setting when a release opens, so a save applies from the next preview, not to the track already playing.
- **Heard (§22) counts against what played.** The half-a-track rule measures half of what's left after the start point, so a short single started at 80% can still be marked heard. The 30-second rule is unchanged.


## 33. Hiding releases from your collection

Decided and built 2026-11-29; tried live 2026-11-30. Code: `bandcamp/collectionHide.ts`, `ownerPost.ts`, `requests.ts` (`hideCollectionItemRequest`), `hooks/useCollectionHide.ts`, `background/itemListHandlers.ts` (`setCollectionHidden`), `content/itemList/ItemCard.tsx`. Hidden releases now stay yours and get a list of their own, with unhide: §35 replaces the parts below marked *superseded*.

### Why

The collection takeover (§24) hides Bandcamp's own cards, and with them each card's "hide album" / "hide track" link (`.bottom-owner-controls .hide-item a`). Users with Crater on couldn't hide anything. Not to be confused with Crater's own *Hide* on recommendations (§22), which never touches Bandcamp.

### How Bandcamp does it

Read 2026-11-29 from its public scripts (`collection_owner-*.js`, `hideUnhideItem`; `global_foot2-*.js`, `Crumb.ajax`):

- `POST https://bandcamp.com/api/collectionowner/1/hide_unhide_item`, JSON: `{fan_id, item_type, item_id, action: "hide", collection_index: null, crumb}`. `Crumb.ajax` with JSON puts the crumb inside the body; it comes from the fan page's `data-crumbs` under the endpoint's path (present in `me-fan-page.html`).
- `item_id` is the entry's id, the same one the reorder sends (§29). Gifts add `gift_ids`; we don't hide gifts.
- Success answers `ok: true`. An expired crumb answers `{error: "invalid_crumb", crumb}` and is retried twice with the new one.

### What we do

- **A "hide" button on each collection card** (not the wishlist), labelled "Hide *artist – title* from your collection". The card goes at once; the worker reads your fan page signed in for the crumb, posts, and on `ok` records the move here. A failure puts the card back and says why. No confirm, like Bandcamp's link. *Superseded by §35:* it no longer drops the release from your collection here, and unhide is ours now.
- **`item_type`** is `album` or `track` from the itemKey. **Unverified:** what Bandcamp expects for a physical package purchase.
- **`item_id`** comes from the stored collection order, else the release id (the same for albums and tracks, §29).
- **The collection skips hidden entries.** `collection_items` items carry `hidden` (null in every fixture; Bandcamp sets 1). `parseCollectionPage` drops entries with it set from both items and order, as Bandcamp's own grid does, but still pages on from their tokens. **Unverified:** whether the owner's `collection_items` returns hidden entries at all. The hidden list keeps them (§35).
- **Session Origin rule** (§28) covers the endpoint too, with `X-Requested-With` like the others.
- *Superseded by §35:* tags on a hidden release stay, since it stays yours.


## 34. Collection cards keep Bandcamp's card parts

Decided and built 2026-11-30. Code: `bandcamp/collection.ts` (`toEntryCard`), `collectionEdit.ts`, `collectors.ts`, `ownerPost.ts`, `background/itemListHandlers.ts` (`editCollectionNote`, `getCollectors`), `db/collectionOrder.ts` (`withNote`), `hooks/useCollectionNote.ts`, `hooks/useCollectors.ts`, `content/itemList/CollectionCardDetails.tsx`, `NoteEditor.tsx`, `CollectorsList.tsx`, `ui/TextArea.tsx`. Tried live for display, the editor and the collectors list; **saving a note not yet tried on a live account**.

### Why

The collection takeover (§24) hides Bandcamp's own cards, and with them everything they offer beyond the release: the download link, your note ("Why do you love this album?") with its favourite-track picker, the featured track, and "appears in N other collections". Users lost those by turning Crater on. We rebuild each part in our card rather than show Bandcamp's markup, so tags, filters and selection keep working.

### How Bandcamp does it

Read 2026-11-30 from `collection_items` answers on your own page and `collection_owner-*.js`:

- **The owner's `collection_items`** carries per item `why`, `featured_track`, `featured_track_title`, `featured_track_is_custom`, `is_private`, `sale_item_type` and `sale_item_id`, plus per page `redownload_urls` keyed by `sale_item_type + sale_item_id` (`p409037027`) and full album `tracklists` keyed by `a<id>`.
- **Saving a note:** `POST /api/collectionowner/1/edit_collection_item`, JSON `{fan_id, item_id, item_type: "a"|"t", why, favtrack_item_id?, crumb}`, the crumb from `data-crumbs` under that path. `ok: true` on success; an expired crumb is retried twice like the hide (§33). Notes over 500 characters are refused (`MAX_WHY_LENGTH`).
- **Who else has it:** `tralbumcollectors/2/reviews` and `/thumbs` (§1), first page.

### What we do

- **The card's parts are stored with the collection order** (`CollectionOrderEntry.card`), not on `items`: they're yours alone. A stored order without cards forces one full collection read so existing users get them.
- **Under the title:** "track" on a track (shown on hover, like Bandcamp's), or "featured track / favorite track: …" on an album with more than one track; your note with "edit", or the "Why do you love this …?" link; "appears in N other collections", which opens up to 3 reviewers with their notes and up to 20 avatars, leaving you out.
- **The editor:** the favourite-track picker (albums with more than one track, not private; a blank choice keeps Bandcamp's), a 500-character counter, Save (only once something changed) and Cancel. On `ok` the stored card is updated, so a reload shows the note.
- **Actions:** "download" (a link, new tab) when Bandcamp gave a download URL, and "hide album/track" (§33).
- **Session Origin rule** (§28): its `regexFilter` names the owner endpoints by one pattern, `api/collectionowner/1/[a-z_]+`. Naming hide and edit separately overflowed Chrome's 2KB compiled-regex limit; Chrome then drops the whole rule, and every signed-in post (wishlist, cart, reorder, hide) failed with "Rule with id 1 was skipped". Check `chrome.declarativeNetRequest.isRegexSupported` before widening it.
- **Grid and hover** match Bandcamp's collection: 230 px cards, five to a row on its 1234 px grid, and a dotted frame on hover or focus.


## 35. Hidden items and gifts given as sub-tabs of the collection

Decided and built 2026-11-30. Code: `bandcamp/collection.ts`, `requests.ts` (`collectionListRequest`), `background/syncMe.ts` (`syncOwnerList`), `db/repo/collectionOrder.ts` (`getOwnerList`, `putOwnerList`, `moveHiddenEntries`), `db/repo/itemLists.ts` (`listEntryItems`, `pruneItemData`), `background/itemListHandlers.ts` (`listItems`, `setCollectionHidden`), `hooks/useCollectionHide.ts`, `content/itemList/ItemListApp.tsx`, `lists.ts`, `takeOverItemList.ts`. Tried live; unhide tried only with the request blocked.

### Why

Bandcamp's "gifts given" and "hidden items" links open its own paged sections below the items. Under our full list they opened tens of thousands of pixels down, and their cards had none of Crater's tools: no tags, no selection, no filters.

### How Bandcamp does it

Read 2026-11-30 from `fan_2017-*.js` (`getItems`) and live answers:

- **`POST /api/fancollection/1/hidden_items`** and **`/gifts_given_items`**, the same body and item shape as `collection_items`. Gifts given answers "missing key dupe_gift_ids" without `dupe_gift_ids` (we send `[]`). Paging past a gift sends `older_than_is_gift: true`.
- **Gift items** carry `gift_id` and `gift_recipient_name`; they have no download link.
- **Hidden items** carry `hidden: 1` and can include hidden gifts. The fan page's `hidden_data` and `gifts_given_data` give the counts.
- **Unhide** is the hide post (§33) with `action: "unhide"`. Hiding a gift sends `gift_ids` too.

### What we do

- **Sub-tabs in the collection tab:** "visible N · hidden items N · gifts given N" (Radix tabs). Each is a full Crater list: search, tag filters, selection, bulk tagging, preview, card parts (§34). Only "visible" stands in for Bandcamp's list and can be reordered. Bandcamp's own links and sections are hidden while ours stand in.
- **Sync:** after the collection, both lists are read whole on every sync (they're short), stored beside the order (`collectionOrder.hidden`, `.giftsGiven`; no schema version, the fields aren't indexed). A failure leaves them as they were and doesn't fail the sync.
- **Hidden releases stay yours:** they keep their `collection` ownership row, so recommendations still leave them out and crate mates still count them. The visible list leaves them out by the stored hidden list. Hidden gifts don't count as yours.
- **Gifts you gave aren't yours:** no ownership row, so they count for nothing in scoring. Their items are stored for the cards, and their tags survive the full sync's prune while they're in the list. Cards say "gift to *name*" and "given *date*", with no note and no hide.
- **Hide and unhide** move the card between the two lists and update both counts at once, before Bandcamp answers (`withMoves`); a refusal moves it back and says why. On `ok` the worker moves the stored entries to the top of the other list (`moveHiddenEntries`), and the next sync reads Bandcamp's own order.
- **Not done:** hiding or unhiding a gift (needs its `gift_ids`).

## 36. Stacks

Decided 2026-11-28, built 2026-11-28. Roadmap: *Stacks*. The [Stacks doc](https://claude.ai/artifact/SQ2SuhM3SZSi5YZApkxaRx) has the mockups, the user flow and every state.

### What it is

- **A stack is a set of releases you pick.** Crater shows what their buyers have in common, ranked by how many of the releases agree. It is Also bought for a mood, a scene or a set.
- **One home: a Stack tab in the sidebar**, next to Also bought and Crate mates who own this. No For you sub-tab, no stack page, no list page.
- **The sidebar also shows on your own profile**, with the Stack tab only, collapsed by default and with its own open state. `sidebarOpen` covers every release page, so sharing it would collapse those too. Open, it overlays the right edge of the grid; Bandcamp's grid layout is left alone.
- **One active stack at a time**, held across pages in `chrome.storage.local`, picked from a select: your stacks (newest first, with ready / 11 buyers left / waiting for budget / queued behind 2), then tag stacks.

### Saved stacks and tag stacks: one table

- `stacks` (`++id, &tagId, updatedAt`): `{ id, mode, muted, openedAt, updatedAt }` and either `{ kind: 'own', name, items }` or `{ kind: 'tag', tagId }`.
- **Own stacks** save themselves once a 2nd release is added. Name: the first release's artist, editable. Unopened for 30 days, they sink in the picker.
- **Every tag is a stack, linked, not copied.** The row stores only mode, mutes and `openedAt`; releases and name come from the tag, so it grows with it. The row is made on first open, and deleted with its tag. A tag import matches tags by name, so rows whose `tagId` is gone are dropped after one. With tags off (§31) the tag group is hidden, and so are the bulk bar and tag filter entries, since the collection and wishlist go back to Bandcamp's own tabs.
- In the full backup as a new table in `TABLES_ADDED`; older backups have none. Tag files don't carry stacks.

### Ranking

- **Each release is scored as Also bought scores it** (§6, §12, §17): whose buys count, Wilson share, lift, damped omnivores, crate mate boost, keeping the top ~200 instead of 30.
- **A release agrees with a pick** when the pick passes `isConfident` there (at least 2 co-owners, cautious lift ≥ 2), so staples don't agree everywhere.
- **Common ground sorts by agreements, then by average strength**, each release's scores divided by its own top score so a 5,000-buyer release and a 30-buyer one have an equal say. Why not average × agreeing/M, the first draft: with Wilson shares a pick 2 of 3 releases point to beat one all 3 point to (worked example in the doc). Sorting by agreement makes the row's "via 3 of 5" exactly what the order means.
- **Over 10 releases**, a pick needs a quarter of the releases to agree, and sorts by that share ("via 14 of your warehouse releases").
- Releases with no listed buyers are left out of M. "K buyers" on a row counts distinct fans, so one crowd that bought everything doesn't look like broad agreement.
- **Lately** ranks the buyers' purchases of the last year, faded as Fresh does (§11, `scoring/fresh.ts`), from `fanMatches.matchTimes`. It counts only buyers whose read reaches that year: full reads, and quick reads anchored within it. A quick read covers 100 items before purchase + 90 days (§12), so older buyers have no recent buys in it; reading their newest items instead was considered and not chosen. With few buyers counting, the switch stays on and its state says "from 6 of 312 buyers". *Anything goes* was dropped.
- **Left out:** the stack's own releases, what you own, hid or have in your cart; wishlisted by default, with *Include wishlisted* on the empty state. Muted picks only in their stack.
- **Tracks** count their album's buyers, as the sidebar's switch does by default. No per-stack switch.

### Reading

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

### Ready and refine

- **Ready signal:** a comeback-style callout on the collapsed sidebar (§30), "Late night dub is ready · 24 picks". A browser notification is later.
- **Refine loop:** every release row's menu gets *Add to stack* and *Not for this stack*. Muting hides a pick in that stack only; Hide still hides it everywhere.
- **Custom domains** work like any release: the scanner reads them through `tralbum_details` and `tralbumcollectors` (§5). That needs the selling account, as the heart does (§28), so *Add to stack* is disabled only when no seller is known (no stored `bandId` for the item, its album or its track), with "Open the release on Bandcamp to add it" in a tooltip.

### First, an offline check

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
- **Ready callout:** stacks seen reading are kept in `stacksReading` (storage); when one of them is listed as done (nothing reading, queued or held by the budget) and has picks, the collapsed sidebar, on release pages and the profile, shows "<name> is ready · N picks" with Open and Not now. It takes the place of the §30 nudge while it shows. A stack that finishes while it's open in the Stack tab gets no callout.

## 37. Tags in the release sidebar

Decided and built 2026-11-30. Code: `content/release/ReleasePageTags.tsx`, `PageAction.press` in `bandcamp/pageActions.ts`. Tested on the `page-actions.html` fixture (jsdom); **not yet tried on a live page**, so whether Bandcamp's handlers answer a scripted click is unconfirmed.

- **Two rows, each named for what it tags:** "Track" or "Album" (from the item key), then "Artist" for the selling account. They replace "You follow …" and "In your wishlist", which looked alike stacked.
- **Only what can hold tags gets "+ tag"** (§14): a release you own or wishlisted, an account you follow. Otherwise the row says "Wishlist or buy to tag" or "Follow to tag". Tags on anything else would be pruned by the next sync and shown nowhere.
- **`getItemTags` answers `{ source, tagIds }`** for owned items too, so the row knows to show *Owned* instead of the heart and cart.
- **Heart and Follow press Bandcamp's own buttons** (`#wishlist-msg` / `#wishlisted-msg .action`, the follow button). Its handlers send the request, and §21's watchers save it and open the picker by Bandcamp's heart. No new requests, and the page's controls and ours can't disagree. Following shows only a *Following* badge: no unfollow from the sidebar.
- **Cart** reuses §28's `setInCart`, starting from the page's own `data-cart`, so a release already in it shows filled.
