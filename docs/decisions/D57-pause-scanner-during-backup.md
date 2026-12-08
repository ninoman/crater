# D57. Pause the scanner while exporting or importing

Decided 2026-12-08 by the maintainer, in the coordinator session, after the live import check found that exporting the real 1.9 GB database hung until the scanner was paused and the worker reloaded. Roadmap: *Database export hangs on a large database; pause the scanner during export and import (D57).*

## What the maintainer said

> "can you find and fix export hanging? also when exporting/importing the database scanner should be paused"

## The rule

- While a database export or import (including import's safety export) runs, the scanner is paused. It resumes afterwards, unless you had paused it yourself before (your pause, D09, wins and sticks).
- The export hang on a large database is found and fixed, not only worked around by the pause.

## What we found (2026-12-08)

- **The hang.** The popup asks for the scanner's status every second, and that counted scanned fans with Dexie's `noneOf`, which steps a cursor through every fan (83k on the maintainer's database). While an export reads the whole database, one count took longer than a second, so a new one started before the last ended. They piled up by the hundreds (seen in `chrome://indexeddb-internals`: read transactions on `fans` running for 20 minutes) and held the browser's database thread at 100 %, so the export slowed to a crawl. With the scanner running, its next write also waited for the export to end, and status reads of the queue stacked up behind that write.
- **The fix.** `countScannedFans` is two indexed counts, all fans minus queued (also made in #130, database review #7). `useScannerStatus` skips a tick while its last ask is unanswered, so no slow status can pile up.
- **The pause.** Export and import share one flag in the scanner's state (`backingUp`, reason `backup`), separate from your pause, so your pause sticks. The worker clears it at every start, so a worker killed mid-backup can't leave the scanner paused. Only one export or import runs at a time; a second is refused, so it can't lift the pause early or double the load.
- **Unpaused exports in the live check were a stale worker.** Two exports right after restarting the test browser didn't pause. Chrome had started the worker from the profile's `Default/Service Worker` cache: it ran `index.ts-BsoSe2j_.js` while `dist/` held `index.ts-DEm7d1t4.js`, because the version (0.30.0) hadn't changed. On a clean start (that folder cleared, no worker reload), the export paused and resumed as it should. `scripts/test-browser.sh` now clears that folder on every start. Users get a new version number with each release, so they aren't affected.
- **Reopened popup.** It showed the idle text while an import ran, because a worker busy importing took seconds to answer. The popup now reads a running import straight from storage (`runningImport`, the `import` key) and shows "Checking for an import in progress…" until the worker answers.
