# D59. The stack-ready callout shows only after a read you started

Decided 2026-12-11. Changes the "Ready callout" of [D36](D36-stacks.md).

The maintainer asked "why do I always see this nudges in the test browser?" (2026-12-10) and approved the recommendation with "Yes, start it" (2026-12-11): show the callout once per read the user started (create a stack, add a release to it, Read now), not for budget waits, background refreshes or other scanner re-reads.

## Why it repeated

Any stack seen reading was watched again, including budget waits, the 7-day buyer-list refresh and newly queued buyers. Each return to done showed the callout, and *Not now* only lasted until the next one.

## As built

- Only `readStack` messages come from you, so its handler arms the stack (`stacksArmed` in `chrome.storage.local`), and only if the read left something to wait for.
- A page that then sees the armed stack reading moves it to `stacksAwaited`. Two steps, so a list loaded before the read can't call it out early.
- When an awaited stack is done, it's dropped as the callout shows, so it shows once, on that page. A stack that finishes while open in the Stack tab gets none.
- As before, a read that starts and finishes while no page lists the stacks gets no callout.
