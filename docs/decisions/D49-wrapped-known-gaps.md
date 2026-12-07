# D49. Wrapped's known gaps before 0.27.0

Decided 2026-12-07 by the maintainer, in the coordinator session, before releasing 0.27.0. Roadmap: *Crater Wrapped: check the release-page callout live (D44)*.

## What the maintainer said

Shown the three known gaps before the 0.27.0 release (callout not checked live, label image cache in memory only, image save stalls in a background tab), the answer was:

> "lets remove wrapped from the release page; cache in memory is ok; image save is also ok"

Then, after the coordinator confirmed that Stack's "ready" nudge isn't Wrapped, they reversed the first part:

> "ohh than please bring back the release callout"

Also 2026-12-07, asked "Wrapped is still behind its dev flag … 0.27.0 users would never see it. Turn it on for everyone before releasing?", the maintainer chose "Keep it hidden".

## The rule

- **The release-page callout stays** (D44). It is still to be checked live on a release page.
- **Accepted as they are:** the band-image cache in `background/wrapped/bandImages.ts` stays in memory only (a restarted worker asks again, ≤ 5 requests), and Save → Image may pause while its tab is hidden (`requestAnimationFrame`), finishing when you come back.
- **Wrapped stays behind its `?wrapped=1` flag in 0.27.0.** The release ships it dark; a later release turns it on for everyone.
