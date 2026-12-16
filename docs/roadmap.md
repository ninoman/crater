# Roadmap: open work

Open work only, by area. When something ships, delete its line here (history lives in git, CHANGELOG.md and `docs/decisions/`). A new request gets a line here before a session starts on it. Areas are defined in [D38](decisions/D38-coordinator-workflow.md).

## Data & scanning

- Dogfood a full sync and scan in Firefox (D26).
- Fix "Parser broken" on release pages you own: `trackinfo[].is_downloadable` is a number (2) when bought (0.31.0 bug).

## Recommendations

- Tune weights and thresholds from real use: lift cap, label-cluster limits, K (D06, D07).
- Artist and Label tabs in the release sidebar, with release dates kept on items (D60, D61): built on `claude/d60-ui-3d79e3`, awaiting merge.

## UI

- Player: albums reserve previous / next from the start, so the player doesn't shift when the track list loads.
- Crater Wrapped: check the release-page callout live (D44).
- Hooks: move the nine hooks that still load data their own way onto `useWorkerQuery`: `useWrapped`, `useStacks`, `useStack`, `useFollowsDigest`, `useScanProgress`, `useScannerStatus`, `useSyncStatus`, `useWorkerStatus`, `useSettings`.

## Release & outreach

- Upload the refreshed Chrome Web Store listing (maintainer, by hand): description, screenshots, promo tile and marquee from `docs/store/`; the new summary ships with the next release. Drop the Wrapped screenshot and line in February.
- Outreach: Instagram launch post for Crater Wrapped (personal account, small carousel)
- Add `web-ext sign` to CI for AMO; uploads to Chrome Web Store and AMO are still manual (`docs/releasing.md`).
- 2–4 weeks of daily use with a few friends who dig.

## Backlog (roughly by value)

