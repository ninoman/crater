# D58. One player per page, kept across profile tabs

Asked 2026-12-10 by the maintainer; settled 2026-12-11 after trying it.

## What the maintainer said

> "When user plays a track from their collection, then they go to the wishlist tab and play another track from there. We have an audio overlap. Actually, can we keep the player view when user navigates from collection to wishlist? Because if we don't stop the audio when they use another tabs, it will be better to show the player. And in this case, when they play another track from wishlist, it just will replace."

## The rule

Since 2027-01-01 only one page's player sounds across all Bandcamp tabs ([D70](D70-one-player-across-tabs.md)).

- A page has one audio element (`PlayerHost`, state in `hooks/playerStore.ts`). A new play from any list replaces the current one.
- On your own profile the player is docked at the bottom, stays through every tab, and is as wide as Bandcamp's profile column. The Stack sidebar and the bulk bar end above it.
- Someone else's profile has the same docked player since 2026-12-25, playing from Bandcamp's own cards ([D69](D69-player-on-other-fans-profiles.md)).
- On a release page the player stays inline under the row, and stops when its list goes away.
- Opening Wrapped stops the player, and so does Bandcamp's own player starting while ours is docked. On someone else's profile that also happens when we hand it a release we can't play (D69).
