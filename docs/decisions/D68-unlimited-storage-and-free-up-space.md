# D68. Unlimited storage, and *Free up space* in the popup

Decided 2026-12-17 by the maintainer, after a preview failed with `AbortError: QuotaExceededError`. Code: `src/manifest.ts`, `src/background/forgetOldData.ts`, `src/background/maintenance.ts`, `src/popup/FreeUpSpace.tsx`.

## What the maintainer said

Shown that the preview's release-date write (D62) hit the IndexedDB quota, and the fix proposed (make that write best-effort, and add `unlimitedStorage`):

> "yes do it on separate branches. for the second one we need also to define a way to “force clenaup” old data"

Asked how *Free up space* should choose what is old (daily cleanup now with 7 days, the same 30 days, or the user picks 7, 14 or 30 days), the maintainer chose **"User picks 7, 14 or 30 days"** (2026-12-17).

## The rule

- **`unlimitedStorage`** joins the permissions on Chrome and Firefox, settling D09's "if the Web Store build ever needs a guarantee". Without it Chrome shrinks the quota as the disk fills and Firefox caps best-effort storage per site, so a heavy scan could stop being able to write. Neither browser prompts for it: Chrome lists no warning, and Firefox dropped the prompt in 77 (bug 1630413; we require 142). A nearly full disk can still refuse writes.
- **Free up space** (popup, Settings tab, above *Clear all data*) runs the daily forget now with the cutoff you pick in its confirm dialog, 7, 14 (default, the maintainer's call: "lets set 14 default") or 30 days: fans not seen in that many days and catalogue reads older than that go, then items nobody owns or points at (D55). The same people are kept as in D09: you, both crate mates boards, fans waiting for a scan. Your own rows are untouched. It sits behind a confirm dialog and shows how much disk Crater uses (`navigator.storage.estimate()`, from the worker) and what it forgot.
- The daily pass and the button share `forgetOldData`; only the cutoffs differ. Crate mates are recomputed when any fan went.
- **Unverified:** how soon the browser hands the deleted space back to the disk (LevelDB compacts later), so the usage line may not drop right away.
