# D44. Crater Wrapped

Decided 2026-12-06, in part. The coordinator asked the maintainer in select boxes, after the placement research (`docs/research/wrapped-placement.md`). Built behind `?wrapped=1`; the look settled 2026-12-07. Roadmap: *Crater Wrapped*.

## Where the story plays

Maintainer's pick: **"Profile tab opens ext. page"**.

- **Entry points stay as researched:** a `wrapped` tab on your own profile (the primary one), the toolbar badge with a popup card, and the release-sidebar callout (D50 later removed the toolbar badge, the popup card and the popup Replay row) (the D30 pattern).
- **Play opens Crater's own full-screen extension page in a new tab,** and the story plays there. It is not an overlay in a shadow root on the Bandcamp page.
- **Why it fits:** the page is ours, so Bandcamp's CSS, key handlers and player bar can't get in the way. It can also call `chrome.permissions.request` (see below), which a content script can't.
- **Wiring:** the content script asks the worker over the message bus, and the worker opens the page with `chrome.tabs.create`. The page is a new HTML entry in the build, like the popup. It gets its summary from the worker over the typed message bus.

## Cover art in the share image

Maintainer's pick: **"Ask for permission"**.

- **Optional host permission `https://f4.bcbits.com/*`,** requested the first time Wrapped is opened. It's asked from the extension page, on a click, because `permissions.request` needs a user gesture. It's an optional permission, so updating Crater doesn't disable it for existing users.
- **Granted:** the page fetches covers with that permission, so the canvas isn't tainted. Covers appear in the saved image, and slides take their colours from the art.
- **Declined:** the saved image falls back to a plain card (type, colour and numbers), and slides use the default palette.
- **Why a permission is needed:** `f4.bcbits.com` sends no CORS header (checked with `curl`, 2026-12-06) and isn't in `host_permissions`.

## After the first view, and saving every slide

Added 2026-12-06, after the maintainer looked at the placement artifact: "after user viewed it, we shouldn't, like, let's say, aggressively show that button or something again, but we need to still have the way that users can review it. And also we need the way for the user for like save or ideally share each slide, not only the end summary."

- **After the first view, no more promotion.** The badge, the popup card and the sidebar callout stop for good. A quiet way back stays:
  - the profile tab, in season;
  - a plain **Wrapped** row in the popup, in season (no longer all year, see below);
- **Every slide can be saved or shared,** not only the end card. Each slide has a share button. Using it pauses auto-advance, and the exported image is that slide at 1080×1920. Details are in `docs/research/wrapped-placement.md` (*Saving and sharing each slide*).

## Music, genres and artists on label releases

Added 2026-12-06, the maintainer's words:

- **Music on every slide:** "each card should have some music playing in the background". Each slide plays a track. The content work picks the tracks, and the visual work handles playback. Browsers block sound until a click, so the extension page opens on a **Start** screen: that click unlocks audio and asks for the art permission above.
- **Genres from Bandcamp's own tags:** "for the genres ... we need to also rely or mainly rely on the Bandcamp's own tags or genres they put on the releases". Genre stats come mainly from the tags and genre Bandcamp shows on each release.
- **Credit the real artist on label releases:** "parse when you might buy a track from a label which was written by the artist ... and also include that into the statistics." A purchase sold from a label's account counts for the artist who made it, where the data names them (e.g. `artist_name` against `band_name`), and the stats include it.

## Comments on the research artifacts

The maintainer's comments, 2026-12-06:

- **The tab's look:** "wrapped tab should have different look a bit glossy like in spotify and stay like that". The `wrapped` profile tab gets a glossy, Wrapped-branded look in the Wrapped palette, unlike our other tabs, and keeps it all season, not only while it's new. The visuals research sets the palette.
- **Not all year:** "it shouldnt stay all year". Wrapped UI shows in season only; the popup row is no longer all year. Settled below: everything is gone after 31 January.
- **Bandcamp Fridays slide:** "if its 0 dont show it". It shows only when you bought something on a Bandcamp Friday that year.
- **Heard slide:** "no need for this". Dropped.
- **"Where your follows are" slide:** "lets have the country too on the same slide". The country goes on the same slide.

## Listening minutes, and data for later years

The maintainer's words, 2026-12-06:

- **No listening minutes:** "we dont need listening minutes". Minutes and the top played release are dropped, and listening seconds are never saved.
- **Gather now, show later:** "for the data we will gather after upload we cant need to show those as we wont have enough info to show, but we can gather info for upcoming years". Four records start when Wrapped ships and are first shown in Wrapped 2027 (details in `docs/research/wrapped-content.md` §2a):
  - where each wishlist and cart add came from;
  - since when a release has been on your wishlist;
  - yearly scan counters;
  - how many owners a release had when you bought it.

## Delivery, timing, animation, money and slides

The maintainer answered the open questions, 2026-12-06:

- **Delivery:** "can we deliver it step by step? creating the minimal version and adding extras? if so it should be under a flag (query param)".
  - It ships in steps: a minimal version first, then the extras.
  - All of it stays hidden behind a query-param flag until it's complete.
- **Expiry:** "yes gone after jan 31".
  - Wrapped disappears after 31 January, past years included: the tab, the popup row, the page and the stored summaries.
  - There's no year switcher.
- **Unlock:** "when full ships". It unlocks when the full version ships, not on a fixed 8 December.
  - The story counts purchases live through 31 December, then freezes as the year's final version until 31 January.
- **Animation:** "we can add new animation library but make sure the code is splitted with lazy loading so it loads only on that page". A new animation library is allowed. It must be code-split and lazy-loaded so only the Wrapped page loads it, not the popup or the content script.
- **Money:** "add parser". Add a parser for Bandcamp's Purchases page, to get the amount actually paid.
- **Slides:** "lets deliver all". All 15 slides from the content research.

## Data (built 2026-12-06, step 1)

- **Purchases** (`bandcamp/purchases.ts`, `db.purchases`, `background/syncPurchases.ts`): `POST api/orderhistory/1/get_items` with `{username, last_token, platform, crumb}`, 10 lines a page, newest first, from the worker with no Origin rule. No page fetch: a call without a valid crumb answers `{"error":"invalid_crumb","crumb":…}`, and the sync retries once with it. An empty `items` with `last_token: null` ends the list.
- Per line: `unit_price` × `quantity` is what was paid, tips included (`base_price` is null on older orders). The item key is `sale_item_type` + `item_id` for `a`/`t`; `g` is a gift card. Payer, card, email, address and download fields never leave `bandcamp/`.
- **Sync:** after the collection and its side lists in every own sync (D04, D39). An incremental one stops at the first page whose lines are all stored, so a visit with nothing new costs 2 requests (crumb, first page); a full one reads everything again, for refunds. Until a read has reached the end once (`me.purchasesRead`, D52), every one reads in full. Paced like the rest, outside the budget. Its failure leaves the other lists synced.
- Checked live 2026-12-06: 1,194 purchases in 121 pages (74 albums, 1,111 tracks, 9 gift cards, 1 gift, 1 pre-order); the 20 newest matched the Purchases page's totals.
- **2027 records** (schema v25, no UI): `listActions` (item, source list, wishlist/unwishlist/cart/uncart, time; from D28's handlers once Bandcamp confirms), `wishlistMarks` (the wishlist row's date when a sync moves the item into the collection; the earliest wins), `scanYears` (requests, fans discovered, fan scans finished, supporter lists finished, per local calendar year), and `purchases.ownersAtPurchase` (the item's `supporterCount` when the sync first sees a purchase made in the last 7 days; null otherwise, so the first backfill doesn't record today's counts as then). Crate mates found per year isn't recorded.

## Genres (decided 2026-12-06, step 2)

- **Store Bandcamp's genre:** the maintainer approved keeping `genre_id` (relayed by the coordinator, 2026-12-06). Collection and wishlist pages carry it per item; `items.genreId` keeps it, for anyone's collection a scan reads. `bandcamp/genres.ts` names the ids: no published table, so it was sampled from Bandcamp's discover API and checked against the fixtures (0 = none; 8 never seen; 27 podcasts, 28 audiobooks).
- **Backfill without extra requests:** `me.genresRead` is set by a full own sync. Without it the next sync runs in full once, which fills in the genres of everything you already own or wishlisted.

## Sub-genres from release tags (decided 2026-12-06)

- **Which buys:** asked which purchases should get sub-genres (release-page tags), the maintainer chose **"This year's buys"** (relayed by the coordinator, 2026-12-06).
- **How:** after each own sync, `scanner/tagReads.ts` queues a `release` job at `TAG_READS` (3.1) for each of this year's buys whose page was never read (no tags, no `tagsRead` mark, no supporter list). The job reads the page alone (one request, the existing parser) and stops; it never pages supporters. It sits in the D05 queue under the daily budget: after anything opened (1–2.75) and the seed lists (3), before seed fans (3.25) and follow reads (3.5). With seeding on, the seed job reads the same page first and the tag read is never queued apart from it. A heavy year costs at most one request per buy, once (≈300), then one per new purchase.
- **Your sound:** the top sub-genres lead, cleaned through the allow-list in `scoring/wrapped/genreTags.ts`, which drops location and mood tags; Bandcamp's broad genre is the line under them, with a coverage line. With no sub-genre known, the genres lead.

## Slides and scoring after the look rounds (2026-12-06)

The maintainer's feedback on real-data captures, relayed by the coordinator in rounds 4–7 (2026-12-06), settled on 2026-12-07 ("all good, let's continue"):

- **Slides removed,** so the story plays 13 slides, then the collage and the end card. The data is still computed (`shownSlides.ts` leaves them out):
  - the intro: "it feels weird and empty. If there's no strong idea for it, remove it";
  - previewed in Crater: "Remove the 'releases previewed in Crater' slide, since Crater is too new". Its low numbers weren't a bug: it counts only plays in Crater's own player long enough to count as heard;
  - the oldest wishlist item: "Remove the oldest-wishlist-item slide unless it has something meaningful to show". It had nothing beyond a count.
- **Early supporter, softened:** it "shows only 5 ... feels too low ... Soften it so the number means something". A buy counts when you were among the first 10 buyers Crater knows of, or within the first 10% of a bigger crowd, and at least one buyer came after you. Crater no longer needs to have read nearly all of Bandcamp's owners. The owner count shown is the larger of Bandcamp's and Crater's (`scoring/wrapped/earlySupporter.ts`). The maintainer confirmed the share on 2026-12-07, asked 10 % or a quarter: "Keep 10%" (`EARLY_SHARE = 0.1`).
- **Follows count only this year:** "It says '146 new follows', but the table shows Germany 125, UK 77, France 55, which add up to more than 146". Cities and countries now count only this year's new artist and label follows with a location, so they add up to at most the headline.
- **Months by sub-genre:** "Months slide: show sub-genres instead of genres". Each month's and season's sound is its top sub-genre, else its top genre (`topSound` in `scoring/wrapped/yourSound.ts`).
- **The collage:** the maintainer picked "Mosaic from the middle" from four options (2026-12-06). Covers bloom in from the grid's centre while the board tilts flat.

## Where the music starts

The maintainer's words, 2026-12-06: "make sure that the track is not playing from the beginning... it should play from around the middle or something... If you have better ideas, please go ahead."

- **Start point:** each slide's track starts at about 38 % of its length, past most intros, and early enough that the excerpt runs to the end of the slide (`scoring/wrapped/audio.ts`). Tracks too short for that start at 0.
- **Fades:** a fade-in of about 0.8 s, and a crossfade between slides.
- **No analysis:** whole tracks are never downloaded to find a loud part.

## How long a slide stays

The maintainer's words, 2026-12-07, after the playthrough with sound: "make that auto sliding a bit longer, so people will can hear their tracks at least several seconds... I think 15 seconds is good."

- **15 s per slide:** every slide moves on by itself after 15 s, short ones included.
- **A shared track plays on:** when consecutive slides keep the same track, it keeps playing without a restart; the maintainer liked that.

## Music, motion and the end card (rounds 8–12, 2026-12-07)

The maintainer's feedback, relayed by the coordinator in look rounds 8–12:

- **End of a slide:** its track fades out over the last 1.8 s when the next slide brings another track; a shared track plays on. Next or back mid-slide crossfades quickly, and a pause holds a fade where it is. The end card's track fades out over 4 s, 20 s in (`useWrappedAudio`).
- **Now playing:** "Title — Artist" in the header while a track sounds; it is also burned into saved videos (D46).
- **Money:** "You put €N back into the music", then "N artists · N labels", as support going to them rather than spending.
- **Slower and alive:** entrances run 1.35× slower (`--wr-tempo`), and placed pieces keep a slow idle sway, bob or spin.
- **Labels:** each label shows its own profile picture: the one stored with your follow, else the account's `bio_image_id` from band_details (at most five requests, kept in memory), else a release cover.
- **End card:** fades in over about 2 s; Replay shows only after the last fact has landed.
- **Loading:** the first open plays the crate's three flips to the end (3.2 s) before Start; later data shows Start at once; reduced motion doesn't wait. The flips changed with D52.
- **Controls beside the frame (2026-12-07):** the maintainer: "maybe we should move the controls out of the frame, and so they can be, let's say, vertically on the right side of the frame, as it so it won't look cluttered", then "the controls column order, top to bottom, is: Close (X icon), Mute, Pause, Save/download". On windows 640 px wide or less the column sits inside the frame's right edge. The progress bars stay in the frame.
- **Back plays too (2026-12-07):** "when paused and we go to prev slide, it should start playing", as next already did.
- **Backgrounds of slides 1 and 2 (2026-12-07):** picked from four options each: the opener is *Midnight* (ink with a teal glow rising from the crate), Backed is *Sunshine* (yellow fading to kraft, ink type, the sticker ringed in ink so it stands off the yellow).
- **No cover twice on a slide (2026-12-07):** "on the background, we show the same album covers as we show in the crate. So please make sure they are not duplicated." Crate mate's background takes the next shared releases, then your other buys; Wishlist's wall leaves out the record waiting in front (`wrapped/backdropCovers.ts`).
- **Shorter loading (2026-12-07):** the maintainer: "the first animation of wrapped page is too long, the records initially should be down facing, and animate to standing and after it it should fade into the `start view`". The three sleeves now start face down and stand up, back one first (1 s in all), then Start fades in over 0.6 s; if the data is still coming, the sleeves go on flipping. Reduced motion still doesn't wait or fade.

> **Ways in and the wait before Start:** D51 hid the ways in until the first full sync; [D52](D52-wrapped-wait-screen.md) reversed it. They show at once, and the page waits on one loading screen that also covers the first sync.

## The profile's way in (rounds 14–15, 2026-12-07)

The maintainer on the first glossy tab and in-page card: "duude this is awful 😃".

- **A pill, not a tab:** "wrapped" sits at the end of Bandcamp's tab row in Bandcamp's link blue with white text and an open-in-new-tab icon. It's a button ("Open Crater Wrapped in a new tab") that opens the story in a new browser tab; Bandcamp's selected tab stays.
- **Native text, steady size:** the label takes Bandcamp's tab-title font, size, weight and spacing. Hover only darkens the blue; Bandcamp's hover underline and border are cancelled so nothing moves.

## Settled

The maintainer, 2026-12-07: "application itself should be open PR with all the changes." The look and behaviour above are settled for the first PR.

## Still open

The cover-art permission on Start and saving each slide as an image moved to D45 (2026-12-07).

- **Release-page callout:** built, not yet checked on a live release page.
- **Label pictures:** the cache of looked-up pictures is in memory, so a restarted worker asks again.
