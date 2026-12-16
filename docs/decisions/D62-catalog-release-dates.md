# D62. Date every release the Artist and Label tabs list

**APPROVED 2026-12-16** (relayed by the coordinator from the maintainer). Area: Recommendations (with Data & scanning). Amends [D60](D60-artist-and-label-tabs.md) §3–§5 and, for the catalogue job only, [D61](D61-keep-release-dates.md)'s "no backfill".

The bug: on an artist whose older releases were stored before D61, the Artist tab put the newest release near the bottom and one from a year ago at the top. Album-search hits sold by other labels got no date: the job read `band_details` only for the artist's own accounts and the page's seller, and the item had no stored `releaseDate`. Best match's tier 3 also kept insertion order instead of D60's "newest release date first".

The maintainer (2026-12-16): "when we are like searching for the releases by this artist, we need to make sure that we populate the release dates and show the information based on that… when we open that tab, we need to make sure that the release information is up to date. The release date is correct and the sorting is right."

Clarified by the maintainer (2026-12-16), relayed by the coordinator: "when previously I'd said that we don't need to backfill, I meant that we don't need to run a separate like requests and stuff like that to backfill the information in our database. But when we explicitly fetching the data, we need to make sure it's updated into the database."

So D61's "no backfill" means no standalone backfill jobs. **Every response we fetch that carries a release date writes it to the item**, never a known date overwritten with null.

## Rule

- When a tab's catalogue loads, every listed release takes its date from a `band_details` discography `release_date` of the account that sells it: the artist's own accounts, the page's seller, the label, and (new) **every other account an Artist-tab search hit is sold from**.
- **New requests**: search hits carry no date and nothing the job already read covers them, so the job reads one `band_details` per such account (cached 7 days as its `band:<id>` record, like any other). An artist on 10 labels costs up to 10 more requests the first time. Unproven hits (ambiguous names) are left out: they're rarely shown.
- The dates read are written to the items we have (`setItemReleaseDates`), never a known date overwritten with null. This is the backfill D61 ruled out, for listed releases only.
- Catalogues cached before this lack those records, so the planner reads them on the next open: no stale undated list is served.
- **One account's bad answer doesn't sink the tab** (live check, 2026-12-16): Arnaud Le Texier's own account sends `/music` on to its release page, and the parser error dropped the whole job. A `/music` that isn't a catalogue now falls back to `band_details` for that account. An account the tab can do without (one of the artist's own, or a label a search hit is sold from) is skipped when `band_details` can't be read either, its rows undated. A failed dates read leaves that account undated. Only the tab's own account (the seller, or the label on the Label tab) failing both ways shows the error. Throttling (429) still pauses and retries as before.
- **Retry** (maintainer, 2026-12-16: "lets fix that retry logic now"; settled the same day). A throttle (429), a lone network error or a pause keeps the `catalog` job queued; the scanner's own back-off and job retry run it again and the tab updates through the `catalog` event, no click. Meanwhile the tab shows its reading state, paused, with the notice's reason and resume time, instead of an error. A parser-broken notice alone doesn't hold it, since the queue keeps running. A dropped job (the tab's own account unreadable) still shows "Couldn't read this catalogue" with Try again; coming back to the tab, reopening the sidebar or reloading the page queues it anew.
- **Order**: Latest is newest date first; undated rows go last, in Bandcamp page order, then search-only ones by id. Best match keeps its tiers, and inside each tier (ties in tier 2, all of tier 3) uses the same date order.

## Fetch paths that see a release date (audited 2026-12-16)

| Path | Writes the date |
| --- | --- |
| Release page, opened or read by a release job (`data-tralbum`) | Yes (`upsertReleasePageItem`, D61) |
| Release job on a custom domain (`tralbum_details`) | Yes (`upsertReleasePageItem`, D61) |
| Follow reads: `band_details` and `tralbum_details` | Yes (`setItemReleaseDates`, D61) |
| Catalogue job: `band_details` reads and `dates` steps | Yes (D61; more accounts read, above) |
| Wishlist card of an unknown item (`tralbum_details`) | Yes, on the new item (D61) |
| **Preview playback**: release page or `tralbum_details` | **Was dropped; now written** |
| **Wrapped's band pictures** (`band_details`) | **Was dropped; now written** |
| `/music`, search, collection pages | Carry no date |
