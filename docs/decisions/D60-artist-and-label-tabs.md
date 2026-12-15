# D60. Artist and Label tabs in the release sidebar

**APPROVED 2026-12-15** (both choices below, as asked by the coordinator and relayed from the maintainer). **Built 2026-12-15** and live-checked in the test browser; settled by the maintainer ("its settled"), with the changes dated below. Area: Recommendations (with Data & scanning and UI work). Builds on [D05](D05-network-and-the-scanner.md), [D06](D06-also-bought.md), [D16](D16-following-as-a-signal.md), [D17](D17-ignoring-compilations.md), [D23](D23-new-from-your-follows-and-notifications.md).

The request: two new sidebar tabs. **Artist** lists every release by this release's artist; **Label** lists the label's other releases when the release is on one. Rows are ranked by our data: releases this release's buyers also own first, then by known owners, then unscanned ones. The maintainer's key requirement (2026-12-15): "the release can be on the labels page but we need to show all from that artist, so we kinda need to search for the artist releases". So the Artist tab must find the artist's releases across accounts (their own Bandcamp account and other labels), not just filter the selling account's catalogue.

## Evidence (2026-12-15, logged out, 10 public requests, no 429s)

| Probe | Result |
| --- | --- |
| `POST bandcamp.com/api/bcsearch_public_api/1/autocomplete_elastic` `{search_text:"Floating Points", search_filter:"b"}` | 1 band result: `id`, `name`, `item_url_root`, `location`, `is_label`, `genre_name`, `tag_names`. |
| Same, `"Stasis"` | 50 results, **10 accounts named exactly "Stasis"** (Kelowna, Philadelphia, Bologna, Guildford, Portland…). The one on Peacefrog isn't identifiable from this. Name collisions are real and common. |
| Same, `search_filter:"a"` (albums), `"Neil Landstrumm"` | 50 releases (the autocomplete cap) across **12 selling accounts**: his own (`neillandstrumm`, 37), Peacefrog, Mord, Exit Records, Cocoon, Running Back, Planet Wax… Each has `id`, `band_id` (seller), `band_name` (the artist line), `name` (title), `item_url_root` + `item_url_path` (a full URL), `art_id`. This is the only source that answers "releases on other labels". |
| Peacefrog release page sold from the label's own account (`peacefrog.bandcamp.com/album/inhabit-the-machines`) | "by Neil Landstrumm" links to `peacefrog.bandcamp.com`; ld+json `byArtist` has a name only. **No link to the artist's own account.** |
| `tralbum_details` of a roster release (José González on Peacefrog) | Sold from `josgonzlez.bandcamp.com`, band id 464220635: a label-managed artist sub-account is the artist's own account. Also returns `label` / `label_id` (City Slang, 2301949115). |
| `band_details-label.json` fixture (Peacefrog) | An `artists` roster (`id`, `name`) and per-release `band_id` (75 from the label's account, the rest from 6 roster accounts). No URLs. |
| `GET peacefrog.bandcamp.com/music` | 16 grid items in HTML + 89 in `data-client-items` JSON, each with `id`, `type`, `band_id`, **`artist`**, `title`, `art_id` and **`page_url`** (relative for the label's own, absolute for roster accounts). One request gives a whole catalogue *with URLs*; `band_details` (127 entries, tracks included) gives none. |

## 1. Finding an artist's releases across accounts

Sources, all read through the worker, logged out:

1. **The artist's own account(s), "trusted accounts".** Found without any search when:
   - the seller's name equals the artist (they sell their own release), or
   - the seller is a label and its `/music` lists items by this artist from a roster account (`band_id` ≠ label): that account is theirs (José González case).
   - Otherwise the **band search** (filter `b`) by the artist name: an account counts only if its name matches exactly (NFKC, lowercase, trimmed, whitespace collapsed; accents kept). Exactly one match: trusted. Several: trusted only if our data ties one to this artist (an `items` row with that `bandId` and the same artist name, or you follow it, D16); otherwise none is trusted (see collisions).
2. **Each trusted account's `/music`**: its full catalogue with URLs.
3. **The album search** (filter `a`) by the artist name: releases on other labels. A result is kept when its `band_name` matches the artist exactly and either its seller is a trusted account or the current seller, or the name is unambiguous (band search found ≤ 1 exact match). Collaborations ("Neil Landstrumm & Brain Rays") are kept only when they come from a trusted account's `/music`.
4. **The local `items` table** adds nothing to *finding* in v1: it has no artist index, and building one over ~1.5M rows is a schema migration for little gain over search. It's used for *ranking* and for collision evidence (by `bandId`, already indexed).
5. **`band_details`** is used only for the Label tab when we know a label's id but not its URL (one request gives `bandcamp_url`).

Not used: links on the release page (none point to the artist when a label sells it), scraping bandcamp.com/search HTML (the JSON endpoint is what the site's own search box uses).

**Name collisions.** With an ambiguous name (several exact-match accounts, none tied by our data), v1 shows only releases we can tie to this artist: the current seller's items by this artist plus album-search results that this release's buyers own (tier 1 below, which is evidence in itself), and a one-line notice: "Several artists are called Stasis on Bandcamp. Showing the releases we can tie to this one." (Choice 2 below.)

**Various Artists and compilations (D17).** On a page whose artist is a VA placeholder (D17 rule 1) the Artist tab is hidden: there's no one artist to search. A comp sold from the artist's account still shows; it scores ×0.5 in tier 1 like Also bought (`COMPILATION_FACTOR`). VA comps the artist appears on aren't found (their artist line is "Various Artists"), which is fine for v1. On a comp's track page the track artist would be the right search term, but it isn't stored on `ReleasePageItem`; later.

**Limits.** Autocomplete returns at most 50 releases per query. For prolific artists whose own account fills the 50, trusted-account `/music` still lists everything there; releases on other labels beyond the 50 are missed in v1.

- Changed 2026-12-15: a trusted account's `/music` can sell other artists (a guest's EP, a comp). Asked "Right now the Artist tab includes them. Should it?", the maintainer answered "Only this artist (Recommended)": the Artist tab keeps releases whose artist line names this artist, collaborations included, and drops other artists' releases.

## 2. Label tab

- **Which label.** (a) The seller is a label: its name differs from the artist, or its `/music` lists several artists, or `band_details` has a roster. Read the seller's `/music` (its URL is the page's origin). (b) Sold from the artist's account with a label set (`labelId` on the stored item, from collections or `tralbum_details`): `band_details(labelId)` for its URL, then its `/music`, 2 requests. (c) Self-released, no label: the tab is hidden.
- Changed 2026-12-15 (live check): a seller named exactly like the artist and not flagged `is_label` is the artist's own account, even when its `/music` lists several artists (a guest's EP, a comp): (b) or (c) applies. Asked whether to fix it so, the maintainer answered "Yes, fix it (Recommended)".
- Rows are the label's whole catalogue minus this release, all artists. Roster accounts' releases come with it.
- Custom-domain labels: `/music` on a custom domain fails CORS (D05). v1 falls back to `band_details` (no URLs) and opens a row through `tralbum_details` on click (one request), as previews already do.

## 3. Ranking

Pure, in a new `scoring/catalog.ts`, reusing `scoring/alsoBought.ts` as is:

- **Candidates**: the catalogue's releases as matchKeys (album tracks folded into their album, as in `fallbackPicks`), minus this release and hidden ones (D22). Owned and wishlisted releases **stay**, marked with the existing badges: it's a discography, and "what am I missing" is the point.
- **Tier 1, bought by this release's buyers**: run `coOwnerVotes(ids, supporters)` over the catalogue's ids with the same `SupporterList`s `gatherAlsoBought` builds (so `releaseBuyers` weights and the "count album buyers" switch apply), then `scoreCoOwned(votes, owners, basis, crateMateBoosts…)`. No `MIN_CO_OWNERS` cut and no pruning: one buyer is enough here, and a catalogue is at most a few hundred ids. Comps ×0.5 (D17). Reason line: "3 buyers of this release have it, 1 is your crate mate" (`formatReason`).
- **Tier 2, known owners**: `supporters(i)` from `weights.ts` (Bandcamp's count, else owners we've seen) > 0, highest first. "12 owners known".
- **Tier 3, unscanned**: newest release date first. "Not scanned yet".
- D16's follow boost doesn't apply: every row is the same artist or label.

## 4. UI

- Tabs, in order: **Also bought · Artist · Label · Stack** (`Tabs` in `ReleaseSidebar.tsx`). Artist and Label hide when they don't apply (VA page, no label).
- An Artist row sold by neither a trusted account nor the page's seller gets an "on <host>" badge. Changed 2026-12-15: the badge is hidden when it would name the account the page is on. Asked whether to hide it there, the maintainer answered "Hide it there (Recommended)".
- Changed 2026-12-15 (maintainer): "`Bought by this release's buyers` but it shouldnt show only those tracks, it should show artists/label all releases, just ordered by our own logic (but also it would be nice if we have a way to change ordering by latest)". The tabs show one list without tier headings, in our order (each row's reason line says why), with a Best match / Latest switch, remembered. On the way, "Latest" was upload order (highest Bandcamp id); asked "What should 'Latest' use?", the maintainer answered "Rename it 'Newest on Bandcamp'", then page order, then real dates (both below).
- Changed 2026-12-15: trying it on Kalahari Oyster Cult's Label tab, the maintainer said "for this `newest` shows wrong releases": upload ids aren't release order. Newest on Bandcamp now follows each account's `/music` order (the account's own newest-first). The Label tab uses its label's page order. The Artist tab interleaves its accounts' pages (each one's first release, then each one's second; the artist's own account first). Search-only releases follow, highest id first.
- Changed 2026-12-15: Latest by real release date. Asked whether to read both `/music` and `band_details`, switch to `band_details` only with links looked up per row, or keep page order, the maintainer rejected the per-row option: "when I dig using the crater, I just go open a release and I basically go almost through every row. So I don't think it would be cheaper." So the switch is **Best match / Latest** again, sorted by `release_date` from each account's `band_details`, merged across accounts. Releases with no date (search-only, or missing from `band_details`) follow in page order, then by id.
- Changed 2026-12-15 (maintainer): "lets remove the `crate mates` tab from popover": the release sidebar's Crate mates tab is gone (D07's "Crate mates who own this"); crate mates stay in the profile tabs, popup and scoring. And "the title says `also bought` but we need something more generic": the sidebar's heading "Fans of this also bought" is now **"Dig deeper"** (their choice); the Also bought tab keeps its name.
- Rows: `AlsoBoughtRow` / `ReleaseRow` with play, heart, cart, hide (D22, D28), plus a small "on Mord" `Badge` when the seller isn't a trusted account. Three `SectionHeading`s split the tiers. No re-sort button: the list doesn't move while open (it isn't re-scored live).
- States:
  - **Loading**: `WorkingState` with the step ("Finding Neil Landstrumm on Bandcamp…", "Reading 3 catalogues…").
  - **Empty**: `EmptyState` "No other releases by Neil Landstrumm found on Bandcamp" / "Nothing else on Peacefrog yet".
  - **Error**: throttled or paused, the existing scanner notices (`useScannerNotices`), with Try again; parser broken, the D06 "Parser broken" pattern (3 in a row, per kind).
  - **Results**: the tiers, the collision `Notice` when it applies.
- Data in a hook `useCatalog(kind, item)` on `useWorkerQuery`; components stay presentational.

## 5. Fetching and caching

- **When**: the first time the Artist or Label tab is shown for a release (not on every sidebar open, not in the background). Requests per artist: 1 search (bands) + 1 search (albums) + 1 `/music` per trusted account, usually 2–4. Label: 1–2. Against a 30,000 daily budget this is noise.
- **How**: a new queue job kind `catalog` (`background/scanner/catalogJob.ts`), one request per run with a cursor (D05), at FOREGROUND and rank −1, so it goes before this release's own supporter pages and gets the lock, pace, budget and 429 back-off for free. Requests in `bandcamp/requests.ts`; parsers `bandcamp/search.ts` and `bandcamp/musicPage.ts`, each with fixtures (`band-page.html` already is a `/music` page; add a label `/music` and both search shapes).
- **Cache**: a new table `catalogs` (schema v27), keyed by source (`band:<id>`, `search:<kind>:<normalized name>`), holding the parsed list and `readAt`. Fresh for 7 days, like supporter lists. Catalogue rows are **not** written to `items`: the D55 forget would delete them daily, and they'd leak into other scorers. The daily forget drops catalogues older than 30 days. Included in backups? No: it's a cache.
- **Release dates** (changed 2026-12-15, see §4): every account read through `/music` also gets one `band_details` read (a `dates` step of the same `catalog` job), stored as `dates` on its `band:<id>` record and so cached with it. An account read through `band_details` gets its dates from that same request. Cost: +1 request per `/music` account, so an artist usually takes 3–6 and a label 2–3.
- Ranking runs on request (`getCatalog { kind, itemKey }`), reading the cache and the same index tables as Also bought; it re-runs when the job finishes (`catalogReady` event).

## Phased plan

**v1** (this decision):
- Data & scanning session: the two search parsers and `/music` parser with fixtures; `catalogs` table (v27) and forget; `catalog` job; resolve flow (trusted accounts, collision rule, label detection).
- Recommendations + UI session: `scoring/catalog.ts` with synthetic-data tests; `getCatalog` handler; `useCatalog`; Artist and Label tabs with all states.
- Live check in the test browser: an artist on several labels (Neil Landstrumm), a roster artist (José González), an ambiguous name (Stasis), a VA comp, a self-released album.

**Later**:
- A chooser for ambiguous names ("Which Stasis?"), remembered per artist name.
- A collapsed "maybe the same artist" group for unproven releases under an ambiguous name.
- Search the track artist on comp track pages.
- Beyond 50 search results (the full-page search).
- Queue supporters of tier-3 rows to move them up (a button, like the old "scan supporters").
- Custom-domain catalogues with URLs.

**Estimate**: 2 work sessions plus a live check. Data session: Sonnet, high effort (parsers and a job kind, well specified). Recommendations + UI session: Opus, high effort (scoring reuse and tab states).

## Maintainer choices (answered 2026-12-15)

1. **New data source: Bandcamp's public search endpoint** (the one the site's search box calls), not in D01. Asked: "…needs a new data source: Bandcamp's public search endpoint… Allow it?" Answer: "Yes, use search (Recommended)".
2. **Ambiguous artist names.** Asked: "When several Bandcamp artists share a name… what should the Artist tab show?" Answer: "Only proven ones (Recommended)". v1 shows only releases we can tie to this artist, with the notice; the chooser and the "maybe" group wait (Later).
