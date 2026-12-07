# D50. Wrapped leaves the popup and the toolbar badge

Decided 2026-12-07 by the maintainer, in the coordinator session, after seeing the first-time popup card and release-page callout (stills from the test browser) and a mock of the toolbar badge. Roadmap: *Crater Wrapped: remove it from the popup and the toolbar badge*. Changes D44's ways in.

## What the maintainer said

- "remove it from the popup but keep on the release page"
- Asked what goes with the card (the NEW toolbar badge and the popup's "Wrapped 2026 · Replay" row), they chose: **"Remove card, badge and Replay row"**.

## The rule

- **No Wrapped in the popup or on the toolbar icon:** the popup's promo card, its "Not now" dismiss, the Replay row and the NEW badge all go, with any code, state (e.g. `cardDismissed`) and tests that exist only for them.
- **Ways in:** the `wrapped` pill on your own profile and the release-page callout (kept, D49). Both stay in season only and behind the `?wrapped=1` gate until a later release turns it on (D49).
