# D47. Wrapped ranks artists and labels by full releases

Decided 2026-12-07 by the maintainer. Roadmap: *Wrapped top artists by releases*. Changes D44's Top artists and Top labels slides.

## What the maintainer said

2026-12-07: "if I might buy a full album from one artist and I can buy just one track from another one, it will be counted similar, equal. If that's how we do it, it's wrong. We need better way to count that. Maybe we need to show how many full releases and not how many tracks we bought from each artist."

Asked how to rank, the same day: **"Releases first, tracks break ties"**.

## The rule

- **Rank by full releases** (album and EP purchases) bought from the artist or label this year, then by **single tracks**, then by the existing tie-break (most recent buy).
- **Both counts show on the slide:** "4 releases · 2 tracks". A zero part is left out ("3 releases", "1 track"). The same rule and text for Top labels.
- **Tracks from one album stay tracks.** Several separate track buys from the same album are not folded into one release: simplest, and they were bought as tracks. They still count one each.
- **A buy is a track** when its item key starts with `t` (as `isTrack` already does); everything else is a release.
- **"Too few":** Top artists still hides unless the #1 artist has at least 2 buys, releases and tracks together.
- **Slide 2's most-backed seller** still ranks by money; it carries the same two counts.
