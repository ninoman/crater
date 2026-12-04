# D40. Heard threshold setting

Decided and built 2026-12-03. Roadmap: *Heard threshold setting*. Code: `shared/settings.ts` (`heardAfterSeconds`), `shared/heard.ts` (`isHeard`), `hooks/useHeardAfter.ts`, `usePreviewPlayer.ts`, `useBandcampPlays.ts`, `popup/settingsSections.ts`. Builds on §22. Tested in jsdom; not yet tried on live pages.

Maintainer, 2026-12-03: "has a lot of DJs, skim tracks pretty quickly. We need to have a setting for how many seconds or percent, like how we count that if 30 seconds of the track is listened, we count it heard, but we need to have a setting for that 30 seconds because some of the DJs will set like 5 or 10 or even like smaller."

- **Setting:** *Count a track as heard after (s)*, under *Previews*, 1 to 60, default 30 (today's rule). Seconds only: §22 has no percent rule for long tracks, so no second setting.
- **Applies to both players** (our previews and Bandcamp's own), so track-level and release-level heard follow it: a release is heard once every track is (§22).
- **Half-a-track rule unchanged:** a track that ends after at least half of it was heard also counts, which only matters for tracks shorter than twice the threshold.
- **Read live:** the players read it when they mount; a save applies from the next preview or page load.
- **Marks already made stay.**
