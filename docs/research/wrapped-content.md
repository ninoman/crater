# Research: what Crater Wrapped could contain

Research only, 2026-12-06. Nothing here is built or decided. The maintainer asked (2026-12-06): "a research session about what can we include in that wrapped. Go and analyze what Spotify does, what SoundCloud does, and what of these features are related to us, and also based on that direction, find other things which we can include in that wrapped." Placement and visual design are covered by the sibling `wrapped-placement` and `wrapped-design` research.

**The short answer:** streaming recaps are built on play counts and minutes, which we mostly don't have. What we do have is better suited to a *collector's* recap: every purchase with its date, how rare each release is (Bandcamp's own owner count), who else owns it (crate mates), what you followed, and what you previewed through Crater. A v1 can ship with no new tracking, except the support slide (slide 2), which needs one new parser for your own Purchases page. The Bandcamp-only angles (rarity, early support, Bandcamp Fridays, labels backed, your crate mate of the year) are the ones Spotify can't copy, so they lead.

"This year" below means purchases and wishlist adds whose `addedAt` falls in the calendar year, in local time.

## 1. v1 shortlist: data we already have

Ranked by how strong and how Bandcamp-specific each slide is. Every slide reads only your own synced collection, wishlist, follows and Crater preview marks, plus owner counts and crate mates already computed. Store names in code terms are in section 4.

| # | Slide | What it shows | Data | Notes |
|---|---|---|---|---|
| 1 | **Your year in records** | Releases bought (albums vs tracks), new artists and labels you backed for the first time, wishlist adds, versus last year | own `fanOwnership` rows: `addedAt`, `itemKey` type, `bandId`, `labelId` | The opener. Year-on-year works because your whole collection history syncs. |
| 2 | **You backed the music** (added 2026-12-06) | What you spent this year and roughly how much of it reached the artists and labels, with your most-backed label or artist and your Bandcamp Friday share | Your Purchases page (`orderhistory`): what you paid, with extras, per currency | **Needs a new parser and sync step** (section 1a). The cheaper fallback, `collection_items.price`, is the list price, not what you paid. Money is opt-in on share cards. |
| 3 | **Deepest cut** | Your rarest buy of the year, "one of N owners", and the share of your buys with fewer than 50 owners | `items.supporterCount` | Bandcamp's count today, not at purchase time; say "owners today". Releases without a count are left out (as in D18). |
| 4 | **Early supporter** | Releases where you were among the first buyers Crater knows of: "you were buyer #3; it has 240 owners now" | your `addedAt` vs other fans' `addedAt` in `matchOwnership`/`fanOwnership`, `supporterCount` | Exact only where we read every supporter (the D18 caveat: ≤ supporter cap). Show counts, never other fans' names. Pre-orders and label subscriptions inflate it; drop those we can tell. |
| 5 | **Labels you supported** | Top 3–5 labels you backed this year: releases bought from each, about how much reached each label and its artists, and your share of its catalogue | `labelId`/`label`, else `bandId` when the seller is a label (D22's `multiArtistSellers` check); the money comes from slide 2's purchases (`selling_band_id`) | Bandcamp-native: Spotify has no labels slide. Use slide 2's tone: "You backed Hyperdub 6 times this year, about €48 for the label and its artists." Show counts only when amounts are off. |
| 6 | **Top artists** | Top 5 artists by releases bought, with the real artist credited when a label sells under its own name | `artist`, `title`, `bandId`, `compilation` | Credit rules in section 1b (title parsing, splits, name variants). Ties broken by most recent buy. Buys, not plays: say "most bought". |
| 7 | **Bandcamp Fridays** | Buys made on Bandcamp Fridays, and your biggest Friday | `addedAt` against a fixed list of Friday dates (00:00–23:59 Pacific) | Dates must be listed in code per year; Bandcamp announces them. Counts here; the money side goes on slide 2. **Hidden when you made no Friday buys** (Arman, 2026-12-06). |
| 8 | **Your sound** | Top genres from **Bandcamp's own** genre and tags, and how the mix moved from last year | `genre_id` from `collection_items` (every buy has one, but we drop it today) for the headline; Bandcamp's release tags (`items.tags`) for the sub-genres; your Crater tags as an optional extra line | Section 1c. Small parse change for `genre_id`; tags filled in the background. |
| 9 | **Crate mate of the year** | The fan whose buys tracked yours most this year, and how many releases you both bought | `crateMates.lately`, `latelyOverlap` (D11) | No privacy flag (reconsidered 2026-12-06): Crater already shows crate mates by name, and their profiles are public on Bandcamp. The only difference is a share image, which goes beyond Crater, so the share card gets a one-tap "hide their name" option and shows the shared count, never their other purchases. |
| 10 | **Found through Crater** | Releases you previewed in Crater's player and then bought or wishlisted, and how many releases you heard via Crater | `heard` with `source: 'preview'` and `heardAt` before your `addedAt` | A fair proxy for "discoveries from Crater", not proof: the preview player also runs on wishlist cards. Say "previewed in Crater first". |
| 11 | **Your year** (a short sequence) | A month strip coloured by each month's top genre, then one card per quarter or season with its top genre and standout buy; busiest month, longest run of weeks with a buy | `addedAt`, `genre_id`, tags | Section 1d. Builds on the old "digging rhythm" slide. |
| 12 | **The crowd you dig with** | How many fans and collections your Crater has read, and how many crate mates you have | `fans`, `crateMates` counts | Lifetime totals, not this year's: `fans` has no first-seen date and forgets after 30 days (D09). Counts only, so no privacy flag. |
| 13 | **Where your follows are** | New follows this year; top cities **and top countries** of the artists and labels you follow | `following.followedAt`, `location` | Only followed accounts carry a location; say "artists you follow". Country parsing below the table. |
| 14 | **Wishlist** | Wishlist adds this year; your longest-waiting wish ("on your wishlist since March 2023: *Title* by Artist", the oldest item you still haven't bought); and how many of your follows' new releases you wishlisted | wishlist rows' `addedAt`, `bandReleases` | We can't tell wishlist → bought reliably (Bandcamp drops the wishlist row on purchase), so no conversion rate in v1. |
| 15 | **Your digger type** (closer) | One of a handful of archetypes from your own numbers, e.g. *Deep digger* (rarity), *Label loyalist* (label share), *Friday hunter* (Friday share), *Early bird* (early-supporter share), *Omnivore* (tag spread) | slides 3, 4, 5, 7, 8 | Our answer to Spotify's Listening Personality / Clubs. Deterministic thresholds, explained on the card, so it isn't a black box. |

Eligibility, like Spotify's (30 tracks, 5 artists): show the recap only with at least ~10 buys this year, and drop any slide whose data is too thin rather than showing a weak one.

*Changed after Arman's comments (2026-12-06):*
- The *Heard* slide is gone.
- Bandcamp Fridays hides at 0.
- The privacy flags on crate mates and the crowd are dropped (section 5).
- The wishlist line is reworded.
- The follows slide adds countries.

**Countries from `location`.** Bandcamp's location is free text the artist types, usually "City, Region" or "City, Country": "Leeds, UK", "Queens, New York", "Berlin, Germany", "Tokyo, Japan". Parse it locally, with no requests:
1. Take the last comma part and look it up in a bundled table of countries with aliases ("UK", "England", "U.S.", "USA").
2. Failing that, look the part up as a US state, Canadian province or Australian state ("New York" → United States).
3. Failing that, look the first part up in a bundled list of a few thousand large cities ("Berlin" → Germany). When the same city name exists in two countries, take the more populous one.
4. Anything else counts as "Somewhere": it's left out of the ranking and counted in a footnote.

Show the top 3 countries with flags and counts, beside the top cities. Wording: "Your follows make music in 14 countries; mostly the UK, Germany and Japan."

## 1a. The support slide: what you spent, and what reached artists and labels

The maintainer's idea (2026-12-06): "we should include this kind of things that you spend this amount of money and like this amount of it went directly to the artist and the labels. ... formulating more into like a support way that you supported artists and labels by this much or something like that. It should be very nice wording so people will kind of feel proud that they're supporting the artists and labels."

### Where the price comes from (checked live, 2026-12-06)

The price check was run read-only in the test browser on the maintainer's account (1,194 purchases since 2021). Only counts were kept; no payer data went into this file.

**`collection_items.price` is not the amount paid.** It is the release's own price, the same field wishlist items carry. Of 874 purchases matched by `sale_item_id`:
- 810 (93 %) equal the order's `base_price`: the price before any extra you chose to pay.
- 68 had a name-your-price extra (`additional_contribution`, often a €0.50 tip on a free track). None of those extras appear in `collection_items`.
- 64 differ from what was paid, because the seller changed the price later (for example, the collection says €2 for a track bought at €1.50).

**The Purchases page has the exact amounts.** `bandcamp.com/<you>/purchases` puts the first 10 orders in `#pagedata` (`orderhistory`). The rest come from `POST /api/orderhistory/1/get_items` with `{ username, last_token, platform, crumb }`, 10 per page and newest first. The first call answers with a `crumb` to send back.

Each item has these fields:
- **Amounts:** `unit_price` (paid, extras included), `base_price`, `additional_contribution`, `discount_amount`, `currency`, `quantity`, `shipping`, `tax`.
- **Dates:** `payment_date`.
- **Type:** `sale_item_type` (`a` album, `t` track, `g` gift card), `preorder`, `merch_id`, `subscription_title`, gift recipient fields, refund fields.
- **Who:** `artist_name`, `seller_name`, `selling_band_id`.
- **Release:** `item_url`, `tralbum_release_date`. The release date is only set on 48 of 2026's 303 orders, so it can't feed collection age.
- **Personal data to drop:** each item also carries the payer's email, card brand and last digits, and download links. The parser must drop these in `bandcamp/` and never store them.

**What it means for the slide:**
- **Source:** the Purchases page, for your own account only. You can only read your own, so other fans' spending is never touched.
- **Cost:** a new parser with a scrubbed fixture, and a sync step that pages it newest first and stops at the last token it stored. That's one request per 10 purchases: about 30 for a 300-buy year, and about 120 once for this account's full history. It's well inside D05's budget. Store per purchase: `saleItemId`, `itemKey` (from the URL), `paid`, `currency`, `paidAt`, `type`, `preorder`, a gift flag and a refund flag.
- **Fallback:** `collection_items.price` with "at list price" in the wording. It needs no new requests, but it misses tips and later price changes.
- **Size of the error:** for this account in 2026, extras were 0.6 % of the money, so the fallback is close for most users. It is wrong for name-your-price fans, and those are exactly the "proud supporter" users.
- **Gift cards** (`g`: this account bought nine, of €20 and €50) are money spent, but not on a release. Show them as "plus €390 in gift cards" and leave them out of per-artist sums.
- **Currencies:** 10 over five years, 8 in 2026 alone (EUR, GBP, USD, AUD, SEK, CHF, NOK, DKK, CAD, HKD in all). That confirms the converted, "about" headline with a per-currency detail view.
- **Bandcamp Fridays:** 24 of 2026's 303 orders fell on a Friday date. In 2026 this account bought 273 tracks and 30 albums, so count tracks and releases separately in the wording ("273 tracks and 30 releases").

### How much reaches artists and labels

From [Bandcamp's fee page](https://get.bandcamp.help/hc/en-us/articles/23020665520663-What-are-Bandcamp-s-fees) (2026-06):
- **Digital:** Bandcamp takes 15 %, or 10 % once the seller has made $5,000 in the past 12 months.
- **Physical:** 10 %, with shipping and tax excluded.
- **Payment processor fees** on top of that are typically 4–6 %.
- The share applies only to the first $100 of an item, and tips count.

From [Bandcamp's own figure](https://bandcamp.com/about): "an average of 82 %" goes to the artist or label.

On **Bandcamp Fridays** Bandcamp waives its share and only processor fees apply ([help](https://get.bandcamp.help/en/articles/15263119-bandcamp-friday-help)). The 2026 dates were Feb 6, Mar 6, May 1, Aug 7, Sep 4, Oct 2, Nov 6 and Dec 4, from midnight to midnight Pacific.

| Purchase | Reaches the seller |
|---|---|
| Digital, normal day | ≈ 79–81 % (≈ 84–86 % for sellers past $5k) |
| Physical, normal day | ≈ 84–86 % of the item price |
| Any, Bandcamp Friday | ≈ 94–96 % |
| Bandcamp's published average | 82 % |

**Recommended estimate:** 82 % on normal days, since Bandcamp publishes it and users can check it, and 95 % on Bandcamp Fridays. Round the result and always say "about". We can't know a seller's tier, the processor fee or the currency fees. Put one line under the figure: "Estimated from Bandcamp's published fees: 82 % on average, nearly all of it on Bandcamp Fridays." This is honest enough: it's Bandcamp's own number applied to your own purchases, labelled as an estimate, and it never claims to be exact.

**"Artists and labels", not "artists":** the money goes to the account that sells the release, and Bandcamp does no splits. A label pays its artists under its own deals. So the wording is "went to the artists and labels", which mirrors Bandcamp's "artists and their labels". It never says "straight into the artist's pocket".

### Wording options (proud, warm, not boastful)

1. **"You put {about $412} into independent music this year. About {$345} of it went straight to the artists and labels who made it."** Breakdown below: "Most backed: {Hyperdub}, {6} releases".
2. **"You backed {63} artists and {21} labels this year."** Big number is the people, money second: "{about $412} from you, about {$345} in their hands." This works without any money too, so it's the share card's safe default.
3. **"Your money stayed with the music."** "{About $412} spent, and about {84 %} of it went to the people who made it. On Bandcamp Fridays, {$96}, nearly every cent."

Breakdowns that fit any of them:
- Your most-backed label and artist, by amount, falling back to count.
- Your Bandcamp Friday total and "nearly all of it reached them".
- "{37} of the artists you backed release on their own". This is a heuristic: no `labelId`, and the seller isn't a label account (D22's check). Say "release on their own", not "unsigned".
- Your first buy of the year: "you started the year backing {artist}".

Avoid: rankings against other fans ("top 5 % of spenders"), "you paid their rent", exact cents, and any price without "about" when it's converted or estimated.

**Privacy:** money is the most personal number in the recap. In the private view it shows in full. On share cards it is **off by default**: option 2 with counts only, and amounts shown only if the user turns them on.

### Does it move to v1?

**Yes, as slide 2,** on the Purchases page. The check showed `collection_items.price` is the list price. The cost is one parser with a fixture, one new table for your own purchases (a schema bump), and an incremental sync step: about one request per 10 purchases, and one full read the first time. That's more than the field-pair change first assumed, but still smaller than any v2 item. It also opens "most-backed artist by money" and exact Bandcamp Friday totals. If it has to slip, ship the slide on `collection_items.price` with "at list price" in the copy, and upgrade later.

**Currency handling:** show the headline in one currency the user picks, defaulting to their most-used. Convert with a yearly average rate bundled with the release, so there's no network call. Mark it "about", and show each currency's own sum in the detail view. Refunds (`refund_amount`) come off the total.

## 1b. Crediting the real artist (top artists and every per-artist count)

The maintainer's note (2026-12-06): "when counting down your top artists, we should ... parse when you might buy a track from a label which was written by the artist. So we need to parse the track names to find the artist names and also include that into the statistics."

### What we have per owned item

- **`items.artist`** is Bandcamp's artist line (`band_name` in `collection_items`). For 158 of 159 matched 2026 purchases it equals the Purchases page's `artist_name`. When an artist sells through their own account under a label, it's already the artist, with `labelId` set. When a **label sells from its own account and leaves the artist field unset**, the line is the label's name, and the artist only appears in the title ("Giuseppe Falivene - Kiril" by *MBM*).
- **`items.title`** is stored. For a track purchase it's the track's title, so "Artist - Title" can be parsed **with no requests**.
- **Per-track artists of an album are not stored.** `release.ts` and `apiRelease.ts` read `trackArtists` (`trackinfo[].artist`) only to set the `compilation` flag (D17), then drop them. They're read only when a release page is visited or scanned.
- **Reusable pieces:**
  - `isVariousArtists` and the stored `compilation` flag (D17).
  - The "contains" rule in `hasCompilationTracks`: an artist that contains the album artist, or is contained in it, isn't foreign.
  - `multiArtistSellers` (D22): is the seller a label's own account? It samples 25 items per seller.
  - `normalize` in `bandcamp/compilation.ts`, which is private today.

**How big it is, on the maintainer's 2026 buys** (303: 273 tracks, 30 albums):
- 40 titles contain " - ".
- **27 of those are sold under the seller's own name**, so the artist sits in the title. That's about 9 % of the year's buys crediting a label as the artist today.
- 4 buys have a various-artists line.
- Split lines show up often: "Boyd & P.O.B", "POB & Taylor", "POB & Boyd", "Riohv, Priori". Note that one artist appears as both "P.O.B" and "POB".

### Counting rules (proposed)

1. **Parse the title only when the artist line can't be the artist.** That is when the seller is a label account (`multiArtistSellers`), the artist line equals the seller's name *and* that seller sells several artists, or the line is various artists.
   - Split at the first spaced dash (" - ", " – ", " — ").
   - Skip a leading position code first ("B1 - Nico Lampariello - Ritmo De Arranque" → "Nico Lampariello").
   - **Keep the artist line** when the prefix equals it or is contained in it ("Resodance - Surface" by Resodance; "Weirdvin - Morphing" by "Weirdvin / Edvin Wikner").
   - **Don't parse** on a one-artist account: "IL-6 - Lhasa" by Resodance may be a catalogue code.
2. **A track and a release each count 1** toward "releases you bought from X". For money (slide 2), each counts what was paid.
3. **Splits** ("A & B", "A, B", "A x B", "A vs B", "A / B"):
   - Credit each artist 1 for counts, and an equal share for money.
   - Split only when each part is also an artist in your collection or a band account you follow. "Simon & Garfunkel" or "Joel R.L. Phelps & The Downer Trio" then stay whole.
   - **"A feat. B" / "ft." / "with B"** credits A only. Guests are too thin to rank on.
4. **Remixes** ("(X Remix)") stay with the track's artist. A remixer credit can come later.
5. **Compilations** (D17 flag or various artists):
   - A **track** bought from one credits that track's artist, from its title or its own artist field.
   - A **whole compilation** credits the **label** (slide 5), not 20 artists. Otherwise one sampler would flood the top 5. This matches D17's down-weighting.
6. **Name variants:**
   - Match on a key: lowercased, trimmed, spaces collapsed, a leading "the " dropped, dots removed ("P.O.B" = "POB"), "&" read as "and".
   - Where the artist has their own account (`bandId` whose artist line is their name), that id wins over the string.
   - Show the spelling you bought most often.

**Where it lives:** title conventions are Bandcamp knowledge, so a pure `creditedArtists(item, sellerIsLabel, knownArtists)` belongs in `bandcamp/`. Tests use real titles from the cases above. The Wrapped counters stay pure functions over its output.

### Coverage and cost

- **Title parsing and splits: no requests.** They run on stored `title`, `artist` and `bandId`, so they're in v1.
- **Albums whose tracks carry their own artist field** (not in the title) need the release page. Only albums from label accounts that weren't read yet need it: up to 30 for this account's year, one request each, queued at low priority under D05's daily budget.
  - Store the per-track artists for **your own** items only.
  - Use them only when the album isn't a compilation. A compilation still credits the label.
  - This is v1.1. It refines the result; it isn't needed for it.
- **The Purchases page doesn't help here:** its `artist_name` is the same artist line.

## 1c. Genres from Bandcamp's own data

The maintainer's note (2026-12-06): "For the genres, we shouldn't rely only on our text because I don't think there will be enough data, but we need to also rely or mainly rely on the Bandcamp's own tags or genres they put on the releases."

### Which field is which

| Field | Whose | Where it comes from | Coverage |
|---|---|---|---|
| `genre_id` on every `collection_items` entry | **Bandcamp's**: the release's main genre, one of Bandcamp's ~26 top-level genres | The sync already downloads it; `bandcamp/collection.ts` drops it | Every buy. In the fixtures 33 of 34 items have one. **No new requests** |
| `items.tags` | **Bandcamp's** release tags, lowercased | Release page ld+json `keywords` (`release.ts`), or the mobile API's `tralbum_details.tags` (`apiRelease.ts`) | Only releases whose page was read by a scan or a visit |
| `tags` / `itemTags` tables | **Your own Crater tags** (D08, D14) | You add them | Whatever you tagged |

The mobile API's tags carry more than we keep:
- `norm_name`.
- `isloc`, which marks location tags.
- A `geoname`.

The fixture release lists "Electronic", "Jazz", "United Kingdom", "downtempo", "house", and "United Kingdom" again. The second "United Kingdom" is flagged `isloc: true`; the first isn't. So location tags must be dropped by `isloc` and also by matching names, and today's parser keeps both.

### Coverage and how to fill it

- **Headline genre:** add `genre_id` to the collection parser and store it on your own items. That's 100 % coverage with no requests.
  - The id → name table (Electronic, Rock, Hip-hop/rap, Experimental, Ambient…) is Bandcamp's fixed discover list. Bundle it once and check it against a few known releases.
- **Sub-genres:** fill missing `items.tags` for this year's buys with the mobile API, one `tralbum_details` request per release.
  - At D05's defaults (30,000 a day, 1–2 s apart), a 300-buy year takes about 5–10 minutes in the background. It's easily done before 8 December, and done again incrementally after each sync.
  - Queue it as low-priority release-detail jobs for your own items only. They don't need supporters.
- **Not measured yet:** the share of the maintainer's 2026 buys that already have `items.tags`. That needs a read of the extension's database in the test browser, and I released that lock after the price check. My expectation is low: own items are only read when you open them, a stack reads them, or a supporter scan reaches them. That's why the genre plan above doesn't depend on it.

### Turning free-text tags into a clean top 5

1. **Headline = `genre_id`:** count buys per genre and show the top 3–5. It's clean by construction.
2. **Sub-genres = tags,** after cleaning:
   - Drop location tags: `isloc`, any tag equal to a location tag on the same release, and a bundled list of countries and big cities.
   - Drop the release's own artist and label names, years and decades as a separate "decades" line, formats ("cassette", "vinyl", "lp", "ep"), and "bandcamp friday".
   - Drop tags equal to the headline genre's own name.
   - Merge spellings by `norm_name` plus a small synonym map ("hip hop" = "hip-hop", "dnb" = "drum and bass").
3. **Allow-list:** count a tag only if it's in a bundled list of genre and sub-genre tags (Bandcamp's discover tags, a few hundred, refreshed per release of Crater). Moods ("chill", "dark"), places and one-off words then never win. Unknown tags still show on a release's own card, just not in the ranking.
4. **Ranking:** each release counts once per kept tag. Show a sub-genre only if it covers at least 5 % of the year's buys and at least 3 releases. With fewer, show the headline genres alone.
5. **Crater tags (secondary):** one line, "and in your own words: *late night*, *to play out*", only when you've tagged at least 10 of the year's buys.

## 1d. Your year, by month and season

The maintainer's note (2026-12-06): "Maybe it's also worth to have, let's say, month by month coverage. ... show how your year went, or like with the seasons maybe, and show like the top genre for the winter, summer, spring, and so on, with some tracks playing on the background."

**How the others do it:** Spotify 2024's *Your Music Evolution* splits the year into up to three phases, each with a made-up genre name and a playlist. Apple's monthly Replay gives a #1 song, artist and album per month. YouTube 2024 had a month-by-month timeline. All three show a few strong moments, not twelve equal ones.

**Proposed sequence (replaces slide 11's single card):**
1. **Month strip.** Twelve cells, height = buys that month, colour = that month's top genre (`genre_id`). The busiest month and the longest run of weeks with a buy are written under it.
2. **Four season cards**, each with:
   - The season's top genre, plus a sub-genre when the tags allow it.
   - The number of buys.
   - **The standout buy:** the rarest release bought that season (lowest `supporterCount`), else the most-bought artist's release, else the first buy.
   - Its preview playing (section 1e).

**Hemisphere:** label by quarter ("Jan–Mar") by default. Use season names only when the browser's time zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) clearly places the user. Australia, New Zealand, South Africa, Argentina, Chile and the like are southern, so Jan–Mar is "summer". This is computed locally with no request. Near the tropics, stay with "Jan–Mar".

**Sparse data:**
- A season with 0 buys gets a quiet card ("a quiet spring: you were listening, not buying") with no genre.
- A season with 1–2 buys shows them without a "top genre".
- Two quiet seasons next to each other merge into one card.
- Under ~10 buys in the year, skip the season cards and show only the month strip.

## 1e. Music on every slide

The maintainer's note (2026-12-06): "each card should have some music playing in the background."

**Mechanics:**
- The existing preview player (D22, D32) plays a release's stream from `tralbum_details`. That's one request per release, made when the slide is about to show and cached for the session.
- Stream URLs expire, so nothing is fetched ahead by more than a slide or two.
- The clip starts at the D32 preview start setting and fades across slides.
- Playback starts from the click that opens Wrapped, which satisfies autoplay rules. One mute button stays on every slide.
- Plays from Wrapped are **not** marked heard: hearing 15 s of each slide shouldn't change D22's state.

**Which track:** a track buy plays itself. An album plays its `featured_track` (from `collection_items`), else its first streamable track.

**When a pick can't play:** the track's `file` is null (streaming off, unreleased pre-order, private, gone). Then try the next candidate on that slide's list. If none plays, keep the previous slide's track going rather than going silent.

**No repeats:** pick slides in order with a set of release keys already used, so the same release never plays twice. Slide 15 is the one deliberate exception (below).

| # | Slide | Plays | Why |
|---|---|---|---|
| 1 | Your year in records | Your first buy of the year | It opens the year where it started |
| 2 | You backed the music | Your top buy by amount paid, else by your most-backed label | The money slide plays where the money went |
| 3 | Deepest cut | The rarest buy itself | The slide is about that record |
| 4 | Early supporter | The release where you were the earliest buyer | Same |
| 5 | Labels you supported | Top label's release you bought most recently | Recency keeps it fresh |
| 6 | Top artists | The #1 artist's track you bought first this year | Their way into your year |
| 7 | Bandcamp Fridays | A buy from your biggest Friday | Ties the sound to the day |
| 8 | Your sound | A buy carrying the top genre and sub-genre, the most typical one (most of the top tags) | Sounds like the genre named |
| 9 | Crate mate of the year | A release you both bought this year, the rarest of them | Shared taste |
| 10 | Found through Crater | The most recent buy you previewed in Crater first | It came through Crater |
| 11 | Your year (month strip, season cards) | Strip: the busiest month's standout. Each season: its standout buy | As in 1d |
| 12 | The crowd you dig with | A buy owned by the most of your crate mates | The crowd's common ground |
| 13 | Where your follows are | The newest release from a follow in your top city | Ties the place to a sound |
| 14 | Wishlist | Your longest-waiting wish | A nudge to finally hear it |
| 15 | Your digger type | Reprise of slide 3's or 6's track, whichever fits the type | A familiar ending |

## 2. v2: new sources that work on past data

These need a new read, but Bandcamp already keeps the data, so they work for every past purchase.

| Idea | What's missing | How we'd get it |
|---|---|---|
| **Formats: vinyl, cassette, digital** | `purchaseKind: 'package'` is parsed but not stored; the physical format isn't in collection data. | Store the package flag on your own purchases, then read the package type from the release page (or the Purchases page's merch fields). |
| **Collection age / release years** (Spotify's Listening Age) | Release dates are stored only for followed bands' releases. | Read the release date from release pages (mobile API, one request each) and store it on `items`. |
| **Artists' cities and countries for everything you bought** | Location is only on followed accounts (`collection_items` has a `band_location` field, but it was empty on the release items in our fixtures). | Read the band page location for bought artists, one request per band under D05. It's today's location, not where they were when you bought. |

## 2a. Record from this release, show from Wrapped 2027

Arman (2026-12-06): data we only start gathering with the update can't be shown this year, "as we wont have enough info to show, but we can gather info for upcoming years". So these start recording when Wrapped ships, and no slide in Wrapped 2026 uses them. Storage is local IndexedDB; sizes are for a heavy year (500 wishlist or cart adds, 1,000 wishlist items, 300 buys).

| Record | What it unlocks in 2027 | What we store | Storage cost |
|---|---|---|---|
| **Source list for wishlist and cart adds** | Crater picks you bought (2026 keeps slide 10's "previewed in Crater first" proxy) | One row per D28 wishlist or cart action: item key, source list (Also bought, For you, Stack…), action, time | About 80 bytes a row, about 40 KB a year |
| **Wishlist-since marks** | Wishlist → bought rate, "waited N months before buying" | Per wishlist item, the date a sync first saw it; when it moves to the collection, keep that date beside the purchase | About 40 bytes per item, about 40 KB, growing only with new wishes |
| **Yearly scan counters** | Fans discovered this year, pages scanned, crate mates found this year | One record per year with about 10 counters, bumped by the scanner | Under 1 KB a year |
| **Owner count at purchase** | Early supporter "bought it at N owners" (2026 keeps slide 4's inferred version) | `supporterCount` saved on your own purchase row when a sync first sees it | About 10 bytes per buy, about 3 KB a year |

All four together stay under 100 KB a year. Listening minutes and the top played release are dropped (Arman, 2026-12-06: "we dont need listening minutes"), so listening seconds stay in memory as today and are never persisted.

## 3. Impossible or not worth it

- **Streams and minutes from the Bandcamp app**: not exposed to the extension.
- **"Top fan" percentile of an artist** (Spotify's top 1 %): Bandcamp has no listening ranks. The early-supporter slide is our honest version.
- **Video messages from artists**, **AI chat about your taste** (YouTube's Ask Music): needs a backend or an LLM; Crater has neither (no backend, everything local).
- **Live multiplayer (Spotify's Wrapped Party)**: no backend. A shareable image is the most we can do.
- **Platform-wide charts**: we only see the fans we scanned, which are shaped by your taste, so "top of Bandcamp" would be wrong.

## 4. Catalogue: what the big recaps include, and what maps to Crater

Availability: **Now** = data we store today; **Track** = needs a new source (section 2) or recording from this release (section 2a); **No** = impossible for us or dropped.

No recap has a "your purchases" angle; Bandcamp has no personal year-in-review for fans (its last company-wide year-in-stats post was 2017). Two small third-party tools exist: tmcw's Val Town script (a cover grid of the year's buys, from pasted purchases-page data) and BC Wrapped (a slideshow from purchases, 2024). Neither uses ownership across fans, which is what Crater adds.

| Service (year) | Item | Crater equivalent | Data | Status |
|---|---|---|---|---|
| Spotify (all years) | Top songs / artists / albums, top-100 with play counts | Top artists and labels by buys (slides 5, 6) | `addedAt`, `artist`, `bandId`, `labelId` | Now (buys, not plays) |
| Spotify (all) | Minutes listened | Dropped (Arman, 2026-12-06) | seconds not kept | No |
| Spotify (all) | Top genres | Your sound (slide 8): Bandcamp's genre, then its tags | `genre_id`, `items.tags` | Small parse change; tags filled in the background |
| Spotify 2022 | Listening Personality (16 types, 4 axes such as familiarity vs exploration) | Digger type (slide 15) | rarity, label share, Friday share, tag spread | Now |
| Spotify 2023 | Sound Town (a city that listens like you) | Cities and countries of your follows (slide 13); a "Sound Town" from crate mates' locations would need fan locations | `following.location` | Now, partial / Track |
| Spotify 2023 | "Me in 2023" characters | Digger type | as above | Now |
| Spotify 2024 | Your Music Evolution (up to 3 phases) | Tag mix by quarter: "spring was ambient, autumn was dub" | `items.tags` × `addedAt` | Now, partial coverage; good v1.1 |
| Spotify 2024 | AI podcast about your year | — | needs an LLM | No |
| Spotify 2025 | Listening Age | Collection age / "bought the year it came out" | release dates not stored for items | Track |
| Spotify 2025 | Clubs (6 listening-style communities) | Digger type | as above | Now |
| Spotify 2025–26 | Wrapped Party (live with up to 9 friends) | Share image only | needs a backend | No |
| Spotify 2025 | Top Song Quiz, Top Artist Sprint | Interaction patterns for any slide (guess your rarest buy) | — | Design (sibling research) |
| Spotify 2026 | Audio Twin (anonymous similar listener) | Crate mate of the year (slide 9) | `crateMates` | Now |
| Spotify 2026 | Time Machine (past years), Intro Track (first song of the year) | Your first buy of the year; past years from the same data | `addedAt` | Now |
| Spotify 2026 | Listening Receipts | A "receipt" of the year's buys with amounts (slide 2's data) | `addedAt`, `price` | Small parse change |
| Spotify | Top-fan video messages from artists | — | — | No |
| SoundCloud 2025 | Top 5 artists, tracks, genres; total plays and time | Slides 5, 6, 8, 12 | as above | Now (no plays) |
| SoundCloud 2025 | Moods through the year | Tag mix by quarter | tags | Now, partial |
| SoundCloud 2025 | Genre Discovery Count | Tags new to you this year | tags × `addedAt` | Now, partial |
| SoundCloud 2025 | Music Doppelgänger (followed profile with highest taste match) | Crate mate of the year | `crateMates.lately` | Now |
| SoundCloud 2026 | Top Scenes, Scene Radar | Tag clusters among your crate mates | `crateMates`, tags | Track (needs a clustering step) |
| Apple 2024 | Monthly Replay, #1 per month | Digging rhythm (slide 11), top release per month | `addedAt` | Now |
| Apple 2024 | Streaks, milestone dates | Longest run of weeks with a buy; your 100th / 500th buy date | `addedAt` | Now |
| Apple 2024 | Top 500 / 1000 listener of an artist | Early supporter (slide 4) | other fans' `addedAt` | Now, partial |
| Apple 2025 | Discovery (new artists) | New artists and labels this year (slide 1) | `bandId` first buy | Now |
| Apple 2025 | Loyalty (artists you return to) | Artists you bought in 3+ years running | `addedAt` × `bandId` | Now |
| Apple 2025 | Comebacks | Artists back after a year or more without a buy | `addedAt` × `bandId` | Now |
| Apple 2025–26 | Highlight Reel, All Time view | Share image; all-time is the same queries without the year | — | Design |
| YouTube 2024 | Monthly timeline | Digging rhythm | `addedAt` | Now |
| YouTube 2025 | Ask Music AI chat, "what animal is your taste" | — | needs an LLM | No |
| Last.fm | Scrobbles vs last year, top new artist | Slide 1 | `addedAt` | Now |
| Last.fm | Discovery rate, concentration, replay rate vs the global average | Share of buys from new artists; label concentration | own data | Now (no global average) |
| Last.fm | Mainstream score, most obscure artist | Deepest cut, rarity mix (slide 3) | `supporterCount` | Now |
| Last.fm | Top tags by month, decades, listening clock | Tags by month (partial); decades need release dates; clock from `addedAt` hour | tags, `addedAt` | Now / Track |
| Deezer 2025 | Taste-compatibility quiz | Crate mate overlap | `crateMates` | Now |
| Amazon 2025 | Poster with a "dream line-up" | A festival poster from your top artists | `artist` | Now (design idea) |
| Bandcamp-native | Bandcamp Friday buys | Slide 7 | `addedAt`, date list | Now |
| Bandcamp-native | Money spent / to artists | Slide 2, "You backed the music" | Purchases page `orderhistory` | New parser and sync step |
| Bandcamp-native | Vinyl / cassette / digital | v2 | `purchaseKind` not stored | Track |
| Bandcamp-native | Releases from follows you wishlisted | Slide 14 | `bandReleases`, wishlist | Now |

## 5. Privacy

Everything is computed and shown locally; nothing leaves the browser unless the user exports an image. Points to settle before design:

- **Other fans' names** (reconsidered 2026-12-06). Inside Crater this is no privacy issue: Crater already shows crate mates by name, and their Bandcamp profiles are public. The one new thing is a **share image**, which leaves Crater and can name someone who never agreed to be posted. So the share card keeps the crate mate's name with a one-tap "hide their name" option, and never shows what they bought beyond the shared count. No flag in the private view.
- **"Early supporter" and "crowd" slides** only show counts and ranks ("buyer #3", "4,210 collections"), never names, so they need no flag.
- **Purchases page data** carries the payer's email and card digits: the parser drops them at the `bandcamp/` boundary and nothing stores them.
- **Money** (slide 2) is personal: shown in full privately, off on share cards unless turned on. Conversion rates are bundled, so no rate service learns what you buy.
- **Scanning stats**: wording only, not privacy. Say "the size of your Crater database".
- **Hidden items** (D33, D35) and anything you hid from recommendations (D22) stay out of every slide.

## Sources

Gathered 2026-12-06 from search results; items marked unconfirmed in the research notes were left out of the catalogue.

- Spotify 2022 Listening Personality: [newsroom](https://newsroom.spotify.com/2022-11-30/everything-you-need-to-know-about-2022-wrapped/), [engineering blog](https://engineering.atspotify.com/2023/1/whats-a-listening-personality)
- Spotify 2023 Sound Town: [newsroom tag](https://newsroom.spotify.com/tag/sound-town); 2023 AI DJ: [TechCrunch](https://techcrunch.com/2023/11/29/spotify-wrapped-2023-adds-ai-dj-and-blend-to-spotifys-annual-personalized-insights)
- Spotify 2024 Music Evolution: [newsroom](https://newsroom.spotify.com/?p=32175); AI podcast: [Google blog](https://blog.google/technology/google-labs/notebooklm-spotify-wrapped/)
- Spotify 2025: [newsroom](https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/), [TechCrunch](https://techcrunch.com/2025/12/03/spotifys-2025-wrapped-becomes-a-multiplayer-experience), [Axios](https://www.axios.com/2025/12/03/spotify-wrapped-2025-new-features), [Fast Company](https://www.fastcompany.com/91454685/spotify-wrapped-2025-eagerly-checking-your-listening-age-everyone-else-is-too)
- Spotify 2026: [9to5Mac](https://9to5mac.com/2026/12/02/spotify-wrapped-2026/), [APH Networks](https://aphnetworks.com/news/32595-spotify-wrapped-2026-adds-audio-twins-artist-trading-cards-time-machine)
- SoundCloud 2025: [SoundCloud community](https://community.soundcloud.com/playbook-articles/2025-playback-the-year-you-shaped-the-sound), [RouteNote](https://routenote.com/blog/soundcloud-playback-2025/); 2026: [Hypebot](https://www.hypebot.com/soundclouds-2026-playback-spotlights-discovery-and-music-communities/)
- Apple 2024: [MacRumors](https://www.macrumors.com/2024/12/03/apple-music-replay-2024-experience-now-live/), [TechCrunch on monthly Replay](https://techcrunch.com/2024/02/20/apple-music-introduces-a-monthly-version-of-replay); 2025: [Engadget](https://www.engadget.com/entertainment/music/apple-music-replay-2025-is-here-to-highlight-your-unimpeachable-music-taste-151224318.html), [MacRumors](https://www.macrumors.com/2025/12/02/apple-music-replay-2025-fully-available/); 2026: [MacDailyNews](https://macdailynews.com/2026/11/30/apple-music-replay-launches-redesigned-highlight-reel-and-all-time-view/)
- YouTube 2024: [YouTube blog](https://blog.youtube/news-and-events/2024-music-recap-youtube/); 2025: [9to5Google](https://9to5google.com/2025/11/24/youtube-music-2025-recap/), [TechRadar](https://www.techradar.com/audio/audio-streaming/the-youtube-music-recap-for-2025-is-rolling-out-now-with-new-ai-tricks-heres-how-to-get-it); 2026: [PhoneArena](https://www.phonearena.com/news/youtube-releases-2026-recaps_id185295)
- Last.fm yearly report: [example page](https://www.last.fm/user/LAST.HQ/listening-report/year)
- Deezer 2025: [TechCrunch](https://techcrunch.com/2025/12/01/deezer-rolls-out-my-deezer-year-2025-its-spotify-wrapped-clone/)
- Bandcamp Fridays 2026 dates (Feb 6, Mar 6, May 1, Aug 7, Sep 4, Oct 2, Nov 6, Dec 4): [Bandcamp blog](https://blog.bandcamp.com); 2025 dates (secondary): [Hypebot](https://www.hypebot.com/bandcamp-friday-schedule-2025/); 2025 totals: [Clash](https://www.clashmusic.com/news/bandcamp-fridays-generated-19-million-in-2025/); revenue share: [Complex](https://www.complex.com/music/bandcamp-fridays-millions)
- Bandcamp fees: [What are Bandcamp's fees](https://get.bandcamp.help/hc/en-us/articles/23020665520663-What-are-Bandcamp-s-fees), [about page (82 % average)](https://bandcamp.com/about), [Bandcamp Friday help](https://get.bandcamp.help/en/articles/15263119-bandcamp-friday-help), [purchase history help](https://get.bandcamp.help/en/articles/15263232-how-do-i-see-a-list-of-my-previous-purchases)
- Bandcamp company stats: [2016 year in stats](https://daily.bandcamp.com/lists/2016-the-year-in-stats)
- Third-party tools: [tmcw's Bandcamp Wrapped](https://macwright.com/2024/12/06/bandcamp-wrapped), [BC Wrapped](https://www.producthunt.com/products/bc-wrapped)
