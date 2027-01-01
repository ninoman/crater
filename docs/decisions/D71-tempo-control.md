# D71. Tempo control on every player

Asked 2026-12-31 by the maintainer; design chosen the same day, settled 2027-01-01 ("Settled, merge both", with [D72](D72-track-bpm.md)).

## What the maintainer said

> "One user was complaining that on the wishlist collection player […] he uses another extension which adds pitch control, but it only works with the default Bandcamp player, and when we override it, ours doesn't have the pitch control." (2026-12-31)

On the wireframes (three directions, then three docked designs):

> "I like the A solution for the dig deeper sidebar. […] make sure that when you change the tempo, that size of that control button never changes […] it shouldn't be plus minus 50. The last option should be wide. It should go from […] minus 100 to 100 actually. But for the docked player, we have a plenty of space there. So let's make sure the tempo is accessible without extra clicks."

> "2, top line"

> "Make sure to implement [key lock] correctly. It should sound good."

On the build, with the button first at the end of the timeline (2027-01-01):

> "maybe we should [place] bmp and tempo button in this area above the player? its always empty right?"

> "it should sit right above the player"

> "when playing a new track, the tempo pitch should reset to 0."

On the docked player (2027-01-01), which took its slider from 260 to 180 px:

> "lets make tempo slider here a bit smaller"

On how key lock sounds, in the test browser (2027-01-01):

> "key lock is good"

## The design

- **Sidebar player:** a button of one fixed width right above the player, at its right edge, shows the tempo and opens a panel: fader, range, key lock, reset.
- **Docked player:** the same parts in its top line, with no pop-up. Too narrow for them, it has the sidebar's button.
- **Ranges** ±6, ±10 (first), ±16 and Wide (±100).
- **A new track starts at ±0%**, before it's heard. Pausing and seeking keep the tempo.

Told to the maintainer as the session's picks:

- **Key lock** starts off: speed and pitch move together, as on vinyl.
- **Key lock and the range are remembered**; the tempo itself isn't saved or shared between tabs.
- **Keys** while playing: − and + by 0.5%, 0 resets.

## Key lock uses the browser's own time-stretching

Bandcamp's stream host sends no CORS headers (checked 2026-12-31), so a page can't read the sound to run a better algorithm on it. That would take the optional `t4.bcbits.com` permission (D46) and downloading each track whole. The maintainer approved the browser's sound, so that alternative is off the table.

Measured in Chromium with test tones, 2026-12-31: the pitch stays exact from 6% to 200% speed. Within ±16%, regular hits in a mix land about 5–16 ms off, and at +16% two of 13 hits came out too soft for the test to count.

Chrome plays no slower than 6.25% of normal speed, so on Wide −94% to −99.5% sound the same; −100% stands still.

Checked live in Chrome, 2027-01-01: the sidebar, a stack, your wishlist and another fan's profile, and that only one tab plays (D70). Unchecked: Firefox.
