# D63. Choose which track a release preview starts on

**Asked, built and settled 2026-12-16** (relayed by the coordinator from the maintainer: "Settled"). Area: UI. Amends [D22](D22-hide-heard-and-play-through.md)'s start track.

The maintainer (2026-12-16): "Currently in the also about section, when we recommend the releases, we play the release from the track which has the most buyers and stuff like that. I think we need to have a setting for that. Either it should start from the first track of the release or from the, let's say, most popular."

## What it does

- A new setting, `previewStartTrack`: `'most-bought'` (default, today's behaviour) or `'first'`.
- **Most-bought track:** the track the most fans bought on its own, else Bandcamp's featured track (`previewStartIndex`, unchanged).
- **First track:** the release's first streamable track.
- Recommendations only. The maintainer (2026-12-16), asked whether it should also cover your own music: "Recommendations only".
  - Applies to every recommendation list: Also bought, Artist and Label tabs, For you, Deep cuts, crate mates, stacks.
  - Your own collection and wishlist previews always start on the first track. This changes them: before, they also started on the most-bought track.
  - Crater Wrapped's clips keep their own pick.
- Picked in the worker's `getPreview`. The request says whether the release is a recommendation (the player's `skipIntro`, the same flag that skips intros).
- Read per preview, so a saved change applies from the next release played.
- In the popup as *Start previews on* (Most-bought track / First track), first under *Listening*.
- Independent of *Skip into each track (%)*, which still skips into whichever track starts.
- Tested: `background/preview.test.ts` (both choices), `hooks/usePreviewPlayer.test.tsx` (the recommendation flag), `shared/settings.test.ts` (an unknown stored value resets).
