# D49. Wrapped leaves the release page

Decided 2026-12-07 by the maintainer, in the coordinator session, before releasing 0.27.0. Roadmap: *Crater Wrapped: remove the release-page callout*. Changes D44's ways in.

## What the maintainer said

2026-12-07, shown the three known gaps before the 0.27.0 release (callout not checked live, label image cache in memory only, image save stalls in a background tab), the answer was:

> "lets remove wrapped from the release page; cache in memory is ok; image save is also ok"

## The rule

- **No Wrapped callout in the release sidebar.** Wrapped's ways in are the `wrapped` pill on your own profile and the popup card. Remove the callout component, its hook and its show-count bookkeeping, and any code and tests that exist only for it.
- **Accepted as they are:** the band-image cache in `background/wrapped/bandImages.ts` stays in memory only (a restarted worker asks again, ≤ 5 requests), and Save → Image may pause while its tab is hidden (`requestAnimationFrame`), finishing when you come back.
