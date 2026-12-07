# D48. Wrapped credits a duo's members

Decided 2026-12-07 by the maintainer, relayed by the coordinator session. Roadmap: *Wrapped credits duo members*. Extends D44's artist credits.

## What the maintainer said

2026-12-07, asked: "should a duo's purchases also count for each member who ranks on their own, so Command D gets credit for 'Command D & Zara'?" The answer was: **"Yes, credit members"**.

## The rule

- **A buy credited to a duo ("A & B") also counts for each member** who is an artist on their own: one you bought solo this or any year, own an account of, or follow. It counts as a release or a track exactly as the duo's buy does.
- **The duo keeps its own key** and its own count. One buy can now appear under two or more keys in Top artists, and in the other artist tallies (Your year's top artist, Year in records' new artists, Slide 2's "artists backed"). That is expected.
- **A member who isn't known on their own gets nothing.** Unknown names are never credited from a duo's line, so "Command D & Zara" gives Zara nothing until Zara is known.
- **Money reached stays per duo.** Top artists shows "about how much reached them": a member gets the duo's full share of the buy, and only the names on the line split it. Slide 2's totals and its most-backed seller come from your Purchases page, not from artists, so nothing is counted twice there.
- **"Boyd & P.O.B" and "POB & Boyd" stay separate keys.** Order-insensitive matching isn't trivial and safe (it would need a sorted key for every split), so it waits for evidence it matters; with D48 both buys also count for Boyd and POB when they're known solo.
- **Where:** `buildCredits` in `src/scoring/wrapped/credits.ts`, with `memberNames` in `src/bandcamp/creditedArtists.ts`.
