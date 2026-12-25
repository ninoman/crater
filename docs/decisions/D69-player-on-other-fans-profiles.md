# D69. Our player on other fans' profiles

Asked 2026-12-24 by the maintainer; settled 2026-12-25 after trying it. Extends D58 and D21. Code: `bandcamp/fanCardPlayer.ts`, `hooks/useFanCardPlayer.ts`, `hooks/useFanCardHearts.ts`, `hooks/fanCardHeart.ts`, `content/fan/`, `getCardPreview` in `background/preview.ts`.

## What the maintainer said

> "When playing tracks from other person's collection or wish list, we don't have our own player there… Is there any particular reason, or we just didn't implement it yet?" (2026-12-24)

Offered the work: **"Yes, start it"** (2026-12-24). Trying it, a "Network Error" dialog showed: **"when whishlisting"**. After the fix: **"It works"** (2026-12-25), then chose **"Settled, merge it"**.

## Playing

The maintainer asked for the player; these details were the session's choices, there to try before it was settled.

- **Bandcamp's grid stays.** We take the click on a card's play button in the capture phase on `document`, before Bandcamp's handler above the grids sees it. That covers both tabs, cards loaded later, and Enter, which Bandcamp turns into a click. The card shows Bandcamp's own pause icon while it plays.
- **An album** starts on the track its card shows (the fan's favourite or the featured one), plays on to the end and stops. **A track card** plays only that track, though it links to the album. Nothing moves on to the next card, and N and P do nothing, as in your own collection.
- **Heart and cart** (D28, D41, D42) act on the playing track, or the release when it has one track, so on an album the player's heart can differ from the card's. What you own gets neither.
- **A release we can't play goes to Bandcamp's player**, with its later clicks, so a play button always does something. A card with nothing to stream is left alone.
- Plays count as heard as anywhere else (D22, D40).
- While a release loads, play/pause does nothing: the audio element still held the last release and resumed it. This is in the shared player, so it holds everywhere.

## Hearts

- **Cause of the dialog:** Bandcamp's wishlist crumb expires after about 30 minutes. Its `Crumb.ajax` retries with a fresh one and succeeds, but the dialog hangs on the first, failed request. So on a page left open a heart is saved and still says "Network Error". Seen on the maintainer's page, open for 2.5 hours (403, 403, 200, 200 per click, since two of Bandcamp's scripts each send it), and reproduced with Crater kept out of the page.
- **So the worker saves them.** We take the click on a card's heart, swap the card's classes as Bandcamp does, and send D28's `setWishlisted`, which reads a fresh crumb each time. Changes go one at a time, so a quick add and removal arrive in order. If the worker can't save one, Bandcamp's handler gets the click after all, dialog included.
- **The player's heart presses the card's** when the release has one here, so the two agree and one tag picker opens, beside whichever was clicked. A track of an album has no heart on the page and goes straight to the worker.
- **Signed out**, Bandcamp's hearts are left alone: they ask you to sign up.
- The tag picker has its own root on `body`: inside the profile header it opened under the docked player.

## Checked

Live in Chrome 2026-12-24, on two fans' profiles: playing, switching, tabs, later-loaded cards, a custom domain, the fallback, and your own profile and release pages for regressions. Heart and cart clicks ran against faked answers; the maintainer then tried real hearts.

**Not checked:**

- Firefox.
- Subscriber-only cards (none found; they have no play button). A card with nothing to stream was only simulated.
- Real cart clicks on a fan page.
- Three heart clicks in a test script, in the first tab opened after an extension reload, reached neither us nor Bandcamp. Three later runs were clean; the cause is unknown.
- The cart button starts out for something already in your cart until a release or band page has been opened in this browser session, as in D41.
