# D70. One player sounds across all Bandcamp tabs

Asked 2026-12-31 by the maintainer; settled 2027-01-01 after trying it. Extends D58 and D69. Code: `hooks/soloPlayback.ts`, `content/watchPagePlayer.ts`, `playStarted` in `background/router.ts`.

## What the maintainer said

> "when playing a track from collection or wishlist, and also playing a track from another tab, browser tab. The first one doesn't stop. We need to make sure that everything is synced and only one player plays music." (2026-12-31)

After trying it: **"Settled, merge it"** (2027-01-01, relayed by the coordinator session).

## The rule

- Starting playback in one Bandcamp tab, ours or Bandcamp's own player, pauses every other. The paused one keeps its track, position and queue, and resuming it pauses the rest.
- The newest request wins: each tab reports when its user last asked for sound, through the worker, which stores nothing. A release still loading, or a queue moving on by itself, never takes the sound back from a later request.
- Every `bandcamp.com` tab takes part, including one where only Bandcamp's player plays.
- In a tab never yet shown, Chrome itself holds the audio until you open it.

## Checked

Live in Chrome 2026-12-31: your collection, wishlist, a release sidebar list, a stack, a crate-mate cover, another fan's cards and Bandcamp's own player, across tabs in both directions; two plays 50 ms apart; a release still loading and a queue moving on while another tab took over; a closed tab, a tab with no player, and a stopped worker.

**Not checked:**

- Firefox.
- Custom domains: Crater doesn't run on them, so their player neither pauses others nor is paused.
- Wrapped's audio: it's an extension page, not a Bandcamp tab, and takes no part.
