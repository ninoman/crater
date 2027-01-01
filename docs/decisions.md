# Decisions

One line per decision. The full text is in `docs/decisions/Dnn-*.md`. Code comments cite these as "decisions §N", which is `Dnn` here (§5 = D05). Read the file before touching scanning, parsing or scoring.

New decision: record the maintainer's words and the date in a new `Dnn-*.md` and add its line here **before** anyone acts on it. When a decision changes, edit its file (note the date) and its line; don't leave the old one standing.

Phase 0 recon was done 2026-10-19, logged out, with curl against live bandcamp.com. Raw responses are in `tests/fixtures/`.

## Data & scanning

- [D01](decisions/D01-confirmed-data-sources.md) Confirmed data sources: supporters, fan collection and wishlist (work logged out), release metadata, `#pagedata`, error shapes.
- [D02](decisions/D02-answers-to-the-spec-s-open-questions.md) Answers to the original spec's open questions.
- [D03](decisions/D03-changes-to-the-spec-s-design.md) Changes to the spec: item key is `tralbum_type + tralbum_id`, never `item_id`, and more.
- [D04](decisions/D04-syncing-your-own-collection.md) Syncing your own collection: identity from `#pagedata`, sync flow (Phase 2).
- [D05](decisions/D05-network-and-the-scanner.md) Network and the scanner: all fetches in the worker, queue, pace, budget, back-off (Phase 3).
- [D09](decisions/D09-popup-controls-and-storage.md) Popup controls, storage estimate, forgetting long-unseen fans (now 30 days, crate mates kept); their orphaned items go too since D55.
- [D10](decisions/D10-full-database-backup.md) Full database backup and restore; import replaces everything but settings, pause and budget.
- [D12](decisions/D12-smarter-supporter-scanning.md) Smarter supporter scanning: rank supporters first, then read, for releases you open.
- [D19](decisions/D19-slimmer-database-gzipped-backups.md) Slimmer database rows (schema v12) and gzipped backups, with golden tests proving identical results.
- [D20](decisions/D20-crate-mates.md) Rename to "crate mates": tables and settings renamed in schema v13.
- [D23](decisions/D23-new-from-your-follows-and-notifications.md) New from your follows: mobile API as the source, schema v15, digest order, mute set, notifications (notifications removed 2026-12-16, D64).
- [D27](decisions/D27-ownership-packed-one-record-per-fan.md) Ownership packed one record per fan (schema v21), with a migration and identical-results proof.
- [D39](decisions/D39-sync-collection-on-visit.md) Sync your collection in the background whenever you open your own profile (incremental, every visit), so redeemed codes show up.
- [D41](decisions/D41-cart-from-the-wishlist-player.md) The player over the wishlist grid has D28's heart and cart button with their filled and in-cart states (2026-12-04).
- [D55](decisions/D55-forget-orphaned-items.md) The daily forget also deletes items nobody owns or points at any more (reverses D09's items-stay line; 578k of 2.13M on the real database) (2026-12-08).
- [D56](decisions/D56-refuse-pre-v21-backups.md) Backups made before schema v21 are refused; the old ownership table and its migration path are dropped (2026-12-08).
- [D57](decisions/D57-pause-scanner-during-backup.md) The scanner pauses while a database export or import runs, then resumes unless you had paused it. The export hang was status polls piling up on a cursor count (2026-12-08).
- [D68](decisions/D68-unlimited-storage-and-free-up-space.md) `unlimitedStorage` on both browsers; popup *Free up space* runs the daily forget now, keeping 7, 14 or 30 days of fans as you pick (2026-12-17).

## Recommendations

- [D06](decisions/D06-also-bought.md) Also bought: match index, scoring, crate mate boost, whose buys count, small-release fallback, re-scoring.
- [D07](decisions/D07-crate-mates.md) Crate mates leaderboard, profile tabs, For you, badge on other fans' profiles.
- [D11](decisions/D11-lately-crate-mates.md) Lately crate mates: recent-buys board alongside All time, re-reading top lately mates.
- [D16](decisions/D16-following-as-a-signal.md) Following as a signal: followed artists and labels give picks a gentle boost, with reason text.
- [D17](decisions/D17-ignoring-compilations.md) Ignoring compilations: high-precision detector, down-weighted per scorer.
- [D18](decisions/D18-deep-cuts.md) Deep cuts: rare releases with only a handful of owners (research in `docs/research/deep-cuts.md`).
- [D36](decisions/D36-stacks.md) Stacks: a set of releases you pick, ranked by how many agree; one table for saved and tag stacks; capped reading.
- [D60](decisions/D60-artist-and-label-tabs.md) Artist and Label tabs in the release sidebar: find the artist across accounts via Bandcamp's public search and `/music`, only releases proven to be this artist's under an ambiguous name; rank by this release's buyers, then known owners, then unscanned; one list with a Best match / Latest switch (approved and built 2026-12-15).
- [D61](decisions/D61-keep-release-dates.md) Keep release dates on items: `releaseDate` filled only from release pages, `band_details` and `tralbum_details` we already read, never overwritten with null; no backfill (approved 2026-12-15).
- [D65](decisions/D65-heard-rows-stay-while-digging.md) With *Hide heard* on, a release marked heard while its row is on screen stays in place until reload, reopen or Re-sort; extends D22's held row (2026-12-16).
- [D67](decisions/D67-virtual-dig-deeper-lists.md) Dig deeper lists over 60 rows render only the rows in view; the playing and focused rows stay rendered (2026-12-17).
- [D66](decisions/D66-version-1.md) Crater leaves 0.x and releases as 1.0.0; from then on breaking changes bump the major version, `feat` minor, `fix` patch (2026-12-17).
- [D62](decisions/D62-catalog-release-dates.md) Artist and Label tabs date every listed release: one `band_details` per other selling account; every fetched date is written to its item (no standalone backfill); newest first, undated last in page order (2026-12-16).
- [D63](decisions/D63-preview-start-track.md) Previews start on the most-bought track (default) or the first track, for recommendation lists only; your own collection and wishlist always start on the first track; Wrapped keeps its own pick (2026-12-16).
- [D64](decisions/D64-remove-release-notifications.md) Settings revision: experience settings first in four groups, Advanced cut to four (seven settings became constants, Background speed sets only the pace); new-release notifications removed with their permission; the New from your follows tab stays (2026-12-16).

## UI

- [D08](decisions/D08-following-tags.md) Following tags: data source, Bandcamp's following tab modified, follow handler, backup.
- [D13](decisions/D13-release-sidebar-follows-the-page-design.md) Release sidebar takes the artist's page colours from `#custom-design-rules-style`.
- [D14](decisions/D14-wishlist-tags.md) Wishlist tags on Bandcamp's wishlist tab.
- [D15](decisions/D15-page-badges.md) Page badges next to release links: owned, wishlist, crate mate count.
- [D21](decisions/D21-tag-on-follow-and-wishlist.md) Tag picker opens on follow and wishlist heart.
- [D22](decisions/D22-hide-heard-and-play-through.md) Hide, heard and play-through: hide and heard stay apart; when a play counts as heard; play a whole list.
- [D24](decisions/D24-wishlist-and-collection-tools.md) Wishlist and collection tools: one takeover for both tabs, CSV export; sort, notes, ratings and prices removed 2026-10-24.
- [D25](decisions/D25-filters-on-recommendation-lists.md) Filters on recommendation lists: built and removed 2026-10-24.
- [D28](decisions/D28-wishlist-and-cart-from-recommendations.md) Wishlist and cart from recommendation rows and the player, incl. custom domains.
- [D42](decisions/D42-album-only-tracks-and-the-cart.md) Album-only tracks: the cart button opens the album and says why; adding one wiped the cart (2026-12-04).
- [D29](decisions/D29-collection-order-and-drag-to-reorder.md) Keep Bandcamp's collection order; drag to reorder.
- [D30](decisions/D30-comeback-nudge-on-the-collapsed-sidebar.md) Comeback nudge on the collapsed sidebar once picks are strong.
- [D31](decisions/D31-turning-tags-off.md) Setting to turn tags off; Bandcamp's own tabs come back, tags are kept.
- [D32](decisions/D32-starting-previews-past-the-intro.md) Setting to start recommendation previews a set percent in.
- [D33](decisions/D33-hiding-releases-from-your-collection.md) Hiding releases from your collection, via Bandcamp's own hide request.
- [D34](decisions/D34-collection-cards-keep-bandcamp-s-card-parts.md) Collection cards keep Bandcamp's card parts (notes, collectors).
- [D35](decisions/D35-hidden-items-and-gifts-given-as-sub-tabs-of-the-collection.md) Hidden items and gifts given as sub-tabs of the collection.
- [D37](decisions/D37-tags-in-the-release-sidebar.md) Tag the release and its artist from the release sidebar.
- [D40](decisions/D40-heard-threshold-setting.md) Setting for the seconds of listening that count a track as heard (default 30).
- [D44](decisions/D44-crater-wrapped.md) Crater Wrapped: Play opens Crater's own extension page; covers through an optional `f4.bcbits.com` permission; 13 slides plus collage and end card, softer early supporter, follows and months rules settled; music starts at about 38 % of each track; 15 s per slide; the profile's way in is a blue pill that opens a new tab; settled for the first PR (2026-12-06/07).
- [D73](decisions/D73-wrapped-year-wording.md) Wrapped in January tells the year just ended and names it; December keeps "this year" (2027-01-02).
- [D45](decisions/D45-wrapped-sharing.md) Sharing Wrapped: each slide saves as a 1080×1920 PNG of its settled frame, settled; video export is a research note, decided later (2026-12-07).
- [D46](decisions/D46-wrapped-video-export.md) Wrapped video export: each slide as a 15 s 1080×1920 MP4 (H.264 + AAC) with its music baked in, rendered frame by frame with WebCodecs; one Save menu (Image / Video); needs the optional `t4.bcbits.com` permission; reverses D45's "video later"; settled (2026-12-07).
- [D47](decisions/D47-wrapped-top-artists-by-releases.md) Wrapped ranks Top artists and Top labels by full releases, single tracks break ties; the slide shows both counts ("4 releases · 2 tracks"); tracks from one album stay tracks (2026-12-07).
- [D48](decisions/D48-wrapped-credit-duo-members.md) Wrapped credits a duo's buys to each member known as a solo artist, besides the duo's own key; the duo's money share is not split with members (2026-12-07).
- [D49](decisions/D49-wrapped-known-gaps.md) Wrapped's known gaps before 0.27.0: the release callout stays (still to check live); the memory-only band-image cache and image save pausing in a hidden tab are accepted; Wrapped ships behind `?wrapped=1` in 0.27.0 and turns on in a later release (2026-12-07).
- [D50](decisions/D50-wrapped-not-in-popup.md) Wrapped leaves the popup and the toolbar: no promo card, no Replay row, no NEW badge; ways in are the profile pill and the release-page callout (2026-12-07).
- [D51](decisions/D51-wrapped-after-first-sync.md) Wrapped's profile pill and release callout show only after your first full sync (Purchases included) has finished, then stay (2026-12-07). Reversed by D52.
- [D52](decisions/D52-wrapped-wait-screen.md) Reverses D51: Wrapped's ways in show at once; before the first full sync (Purchases included) finishes, the Wrapped page shows a waiting screen ("Crate dig") with an estimate, reads purchases first while it waits, and backs off when Bandcamp throttles; settled 2026-12-07. Also waits for purchases a finished sync never read, as after an import (2026-12-08).
- [D53](decisions/D53-log-sync-and-wrapped-errors.md) Profile-sync steps (Purchases included), Wrapped (build, images, image and video save) and database import write their failures to the error log that Copy diagnostics exports; same 50-entry cap, no secrets (2026-12-07).
- [D54](decisions/D54-wrapped-on-for-everyone.md) Turn Wrapped on for everyone: the next release drops the `?wrapped=1` gate (reverses D49's last point); ways in show in season to every user (2026-12-08).
- [D58](decisions/D58-one-player-per-profile.md) One player per page (across tabs only one sounds, D70): on your profile it's docked and keeps playing across tabs, and a new play replaces it (2026-12-11).
- [D69](decisions/D69-player-on-other-fans-profiles.md) Our docked player on other fans' profiles, from Bandcamp's own cards; hearts there save through our worker, since Bandcamp's show a false "Network Error" on a page left open (2026-12-25).
- [D70](decisions/D70-one-player-across-tabs.md) Only one Bandcamp tab sounds: the newest play pauses the rest, which keep their place and can be resumed (2027-01-01).
- [D71](decisions/D71-tempo-control.md) Tempo control on every player: a button with a panel above the sidebar's player, everything in the docked player's top line; ±6 to Wide (±100), back to ±0% on each new track, key lock by the browser (2026-12-31).
- [D72](decisions/D72-track-bpm.md) A track's BPM in our players, at the tempo heard: from two or three 15-second parts of its stream, on a click or for every track played (off at first), with an optional permission (2027-01-01).
- [D59](decisions/D59-stack-ready-only-after-your-read.md) The stack-ready callout shows once per read you started, not after budget waits or background re-reads (2026-12-11).

## Release & outreach

- [D26](decisions/D26-firefox-build.md) Firefox build: one codebase, two builds, per-browser manifest.
- [D38](decisions/D38-coordinator-workflow.md) Coordinator workflow: four areas, test-browser lock, decisions split into files, open-only roadmap (2026-12-03).
