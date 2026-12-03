# D39. Sync your collection when you open your profile

Decided 2026-12-03 by the maintainer, who wrote: "I just got a new code for a release, and when I add it to my collection … when I go to my collection list, it's not visible there because I believe we didn't update the collection, as there were not that buy and even other events we listened to. I think whenever user goes to collection, we need to sync their collection, at least read the records and add to our list at the background to make sure there is no stale data."

- **Cause:** an incremental sync (§4) ran only on startup, on a checkout confirmation page (`/download?cart_id=…`) and on a page view when the last sync was over 24 h old. Redeeming a download code, a gift or any purchase that doesn't end on that page was never seen.
- **Now:** opening your own profile (the page the collection, wishlist and following tabs live on) runs an incremental sync when the last one finished more than 5 minutes ago. It is the same sync as §4: stops at the first page of known items, one request per list when nothing is new, paced by §5, outside the budget. A sync already running is joined, not doubled.
- The open tab fills in without a reload: the takeover reloads whenever the synced count changes (§14).
- Like any incremental sync it can't see removals; the popup's Re-sync still does a full one.
