# Roadmap: open work

Open work only, by area. When something ships, delete its line here (history lives in git, CHANGELOG.md and `docs/decisions/`). A new request gets a line here before a session starts on it. Areas are defined in [D38](decisions/D38-coordinator-workflow.md).

## Data & scanning

- Dogfood a full sync and scan in Firefox (D26).

## Recommendations

- Tune weights and thresholds from real use: lift cap, label-cluster limits, K (D06, D07).

## UI

- Crater Wrapped: check the release-page callout live (D44).
- Profile player: one shared player across the profile's tabs, so switching tabs keeps it playing and visible, and a new track replaces it (no overlapping audio).
- Hooks: move the nine hooks that still load data their own way onto `useWorkerQuery`: `useWrapped`, `useStacks`, `useStack`, `useFollowsDigest`, `useScanProgress`, `useScannerStatus`, `useSyncStatus`, `useWorkerStatus`, `useSettings`.

## Release & outreach

- Outreach: Instagram launch post for Crater Wrapped (personal account, small carousel)
- Add `web-ext sign` to CI for AMO; uploads to Chrome Web Store and AMO are still manual (`docs/releasing.md`).
- 2–4 weeks of daily use with a few friends who dig.

## Backlog (roughly by value)

