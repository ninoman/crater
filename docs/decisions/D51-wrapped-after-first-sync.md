# D51. Wrapped's ways in wait for the first full sync

Decided 2026-12-07 by the maintainer, in the coordinator session. Roadmap: *Crater Wrapped: show its ways in only after the first full sync*. Changes D44's ways in, as narrowed by D50.

## What the maintainer said

On a fresh 0.27.0 store install the money slide was missing, because Wrapped opened before the Purchases sync had run. The maintainer said:

> "lets not show the wrapped tab and lead in the release tab until we have it ready"

Asked what counts as ready, they chose **"First full sync finished"**: show both once your first profile sync, including Purchases, has completed ("Last synced" is set). After that they stay. Until then, nothing about Wrapped shows.

## The rule

- **The profile's `wrapped` pill and the release-page callout show only after your first full own sync has finished**, i.e. after `markSynced` ran with the Purchases step done (the step runs last in `syncMe`). Before that, neither renders. Season and the `?wrapped=1` gate (D49) still apply on top.
- **Once shown, they stay:** a later sync in progress doesn't hide them.
- **A failed Purchases step doesn't block:** `syncMe` logs it and still marks the sync done; Wrapped then shows without a money slide, as today.
- The Wrapped page itself opened directly by URL is not gated.
