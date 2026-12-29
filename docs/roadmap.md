# Roadmap: open work

Open work only, by area. When something ships, delete its line here (history lives in git, CHANGELOG.md and `docs/decisions/`). A new request gets a line here before a session starts on it. Areas are defined in [D38](decisions/D38-coordinator-workflow.md).

## Data & scanning

- Dogfood a full sync and scan in Firefox (D26).
- *Free up space* and `unlimitedStorage`: try them live in Chrome and Firefox and check how fast usage drops after a cleanup (D68).
- Bug: Also bought and the scan status hang on release pages while the daily forget runs on a big database; forget fewer fans per transaction and rest between them (D09).

## Recommendations

- Tune weights and thresholds from real use: lift cap, label-cluster limits, K (D06, D07).
- Artist and Label tabs: fill every listed release's date when a tab loads and sort newest first, undated last (D62).

## UI

- Player on other fans' profiles: still to check live are a real cart add and removal, Firefox, and a subscriber-only card (D69).
- With *Hide heard* on, rows marked heard stay in place until reload, reopen or Re-sort (D65).
- Crater Wrapped: check the release-page callout live (D44).
- Hooks: move the nine hooks that still load data their own way onto `useWorkerQuery`: `useWrapped`, `useStacks`, `useStack`, `useFollowsDigest`, `useScanProgress`, `useScannerStatus`, `useSyncStatus`, `useWorkerStatus`, `useSettings`.

## Release & outreach

- Upload the refreshed Chrome Web Store listing (maintainer, by hand): description, screenshots, promo tile and marquee from `docs/store/`; the new summary ships with the next release. Drop the Wrapped screenshot and line in February.
- Outreach: Instagram launch post for Crater Wrapped (personal account, small carousel)
- Add `web-ext sign` to CI for AMO; uploads to Chrome Web Store and AMO are still manual (`docs/releasing.md`).
- 2–4 weeks of daily use with a few friends who dig.

## Backlog (roughly by value)

