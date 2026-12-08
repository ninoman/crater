# D53. Sync and Wrapped errors go to the shared error log

Decided 2026-12-07 by the maintainer, in the coordinator session. Roadmap: *Log profile-sync and Wrapped errors for Copy diagnostics*. Extends the scanner's error log (Copy diagnostics).

## What the maintainer said

> "if there would be any errors during the purchases page scan or other places of wrapper, will there be logged into our logs? So I can ask user to export the logs and just check it out what was wrong."

Told that only the scanner writes to the log that "Copy diagnostics" exports, and that profile-sync steps and Wrapped errors only reach the console, they chose **"Yes, all of them"**.

## The rule

- **Into the error log:** failures of your own profile sync (wishlist, following, collection, hidden, gifts given, Purchases) and of Wrapped (building the summary, band images, Save → Image, Save → Video). A failed database import too (source `import`, added 2026-12-08 on the maintainer's report that an import error "is not logged into the diagnostics"). Each entry says which step or action failed, with the error's class and message.
- **Same log, same limits:** the existing `logError` store, newest first, capped at 50 entries, exported by Copy diagnostics. Public Bandcamp URLs and Crater's own state only, never cookies, crumbs or tokens.
- Errors raised in a page (the Wrapped page) reach the log through the worker by a typed message; pages don't write storage directly.
