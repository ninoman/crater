# Brief: where each area stands

Crater 0.24.0 (2026-12-02), live on the Chrome Web Store and Firefox Add-ons. MVP and every planned feature so far are built; open work is in [roadmap.md](roadmap.md), decisions in [decisions.md](decisions.md). Keep this file under 3,000 words; one short paragraph per area.

## Data & scanning

`bandcamp/` parses every Bandcamp page and endpoint we use, each with a fixture test (`tests/fixtures/`, refresh with `scripts/refresh-fixtures.ts`). `db/` is Dexie at schema v26 with ownership packed one record per fan (D27), gzipped full backups restorable from v21 on (D10, D19, D56) and a 30-day forget for unseen fans (D09), followed by the items nobody owns or points at any more (D55). The scanner in `background/` reads supporters ranked first (D12), follows' new releases (D23) and stack releases under caps (D36), at a polite pace with a daily budget (D05). Your own collection, wishlist and followings re-sync incrementally on every visit to your profile (D39, ~6 requests when nothing is new), at startup, after checkout and when 24 h stale (D04). Open: dogfood a full sync in Firefox.

## Recommendations

Pure scorers in `scoring/`: Also bought (D06), Crate mates All time and Lately (D07, D11), For you with Fresh and Deep cuts (D18), Stacks with Common ground and Lately (D36), plus the follow boost (D16), compilation damping (D17) and hide/heard exclusions (D22). Offline evals live in `tests/eval/`, perf checks in `tests/perf/`. Open: tune weights and thresholds from real use.

## UI

Injected React UI in shadow roots: release sidebar with Also bought and Stack tabs, profile tabs (Crate mates, For you), Bandcamp's following, wishlist and collection tabs taken over with tags, ordering, hide and sub-tabs (D08, D14, D24, D29, D33–35), page badges (D15), list player with heard marks (a track counts after a set number of seconds, default 30, D22, D40), wishlist and cart (D22, D28; album-only tracks open their album instead, D42; the wishlist's player has both, D41), and the popup with progress, settings, backup and CSV export. Shared components in `src/ui/`.

## Crater Wrapped

A yearly story on Crater's own extension page, on for everyone in season (D44; D54 dropped the `?wrapped=1` gate). The worker builds a `WrappedSummary` (`src/shared/wrapped.ts`) from pure scorers in `scoring/wrapped/`; the page (`src/wrapped/`) plays Start, 13 slides, a cover mosaic and an end-card poster in a 9:16 frame. Slides are built from Wrapped's own pieces in `src/wrapped/ui/` (sleeves, crate, stickers, cover backgrounds) on CSS-only motion, with a still final frame for reduced motion and export. Each slide plays one of its releases' tracks from about 38 % in, with fades and a mute button (`useWrappedAudio`). Ways in: a blue "wrapped" pill on your profile's tab row and a release-page callout, both opening the page in a new tab; none in the popup or on the toolbar icon (D50); all only in season (December to 31 January, `shared/wrappedStore.ts`), shown at once (D52 reversed D51). Before Start, one loading screen (`wrapped/WaitScreen.tsx`) covers loading and your first sync: records flip forward and back one at a time, with the sync's steps, an estimate, and a count and meter for the list being read; while it waits, the sync reads Purchases next and backs off on 429s with a countdown (`background/wrapped/wait.ts`, `syncRetry.ts`; D52). Start asks once for the optional cover-art permission. Controls (Close, Mute, Pause, Save) stand in a column beside the frame. Save opens an Image / Video menu: every slide saves as a 1080×1920 PNG of its still frame (`useSlideImage`, `wrapped/renderSlideImage.tsx`: page CSS and markup through an SVG `foreignObject` onto a canvas; covers inlined with the permission, colour fields without; D45), or as a 15 s MP4 (H.264 + AAC, the end card 20 s) with its music and track line baked in, rendered frame by frame with WebCodecs and `mediabunny` (`useSlideVideo`, `wrapped/renderSlideVideo.tsx`; needs the optional `t4.bcbits.com` permission; D46). Settled 2026-12-07. Open: a live check of the release callout.

## Release & outreach

release-please opens the release PR; CI (`.github/workflows/release.yml`) attaches the zip to the GitHub release. Store and AMO uploads are manual ([releasing.md](releasing.md)). `site/` is the GitHub Pages site (`pages.yml`); `docs/store-listing.md` and `docs/privacy.md` back the listings; `docs/social/` has the Instagram carousel style guide. Open: `web-ext sign` in CI, dogfooding with friends.
