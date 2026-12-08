# D57. Pause the scanner while exporting or importing

Decided 2026-12-08 by the maintainer, in the coordinator session, after the live import check found that exporting the real 1.9 GB database hung until the scanner was paused and the worker reloaded. Roadmap: *Database export hangs on a large database; pause the scanner during export and import (D57).*

## What the maintainer said

> "can you find and fix export hanging? also when exporting/importing the database scanner should be paused"

## The rule

- While a database export or import (including import's safety export) runs, the scanner is paused. It resumes afterwards, unless you had paused it yourself before (your pause, D09, wins and sticks).
- The export hang on a large database is found and fixed, not only worked around by the pause.
