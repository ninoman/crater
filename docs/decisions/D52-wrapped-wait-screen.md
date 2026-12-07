# D52. Wrapped shows its ways in at once and waits on its own page

Decided 2026-12-07 by the maintainer, in the coordinator session. Roadmap: *Crater Wrapped: a waiting screen while the first sync reads your purchases*. Reverses D51; keeps D49 and D50.

## What the maintainer said

> "I said that don't need to show the wrapped tab until we have the data, but it's not that good. Actually, let's show that. And when user click on it, we should open the page. But if we don't have the purchase info yet, we need to show some kind of good loading there and some estimates when they should come back, like in 2 minutes, in a minute, or something like that. Please prepare some screens for that."

## The rule

- **The ways in show again without waiting for the sync** (the profile pill and the release-page callout; season and the `?wrapped=1` gate still apply). D51's first-sync gate goes.
- **Clicking opens the Wrapped page.** If your first full sync, including Purchases, hasn't finished, the page shows a waiting screen instead of the story: good loading, with an estimate of when to come back ("in about 2 minutes", "in a minute", …).
- **Screens first:** mock-ups for the maintainer to choose from before anything is built. The details (states, wording, how the estimate is computed, whether the page moves on to the story by itself) are settled with the maintainer in that round.
