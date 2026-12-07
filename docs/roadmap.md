# Roadmap: open work

Open work only, by area. When something ships, delete its line here (history lives in git, CHANGELOG.md and `docs/decisions/`). A new request gets a line here before a session starts on it. Areas are defined in [D38](decisions/D38-coordinator-workflow.md).

## Data & scanning

- Dogfood a full sync and scan in Firefox (D26).
- Database: one schema bump that drops unused indexes (`releaseSupporters.*fanIds`, `fans.collectionFetchedAt`, `stacks.updatedAt`, `bandReleases.bandId`) and the pre-v21 ownership path (D56).
- Database: delete orphaned items after the daily forget (D55), native status count, and measure per-page ownership writes on large collections.
- Code: Bandcamp markup only in `bandcamp/`, layer rules in Biome, move `tagBackup`/`tagFilter` to `shared/`, split `bandcamp/requests.ts`, test data out of `src/`.
- Code: follows-state save race, one Wrapped palette, dead code, stack wiring in `background/stacks.ts`, shared `DAY_MS` and `plural`.

## Recommendations

- Tune weights and thresholds from real use: lift cap, label-cluster limits, K (D06, D07).

## UI

- Crater Wrapped: check the release-page callout live (D44).
- Hooks: one `useWorkerQuery` for worker data hooks, `useStoredFlag` on `useSharedValue`, Wrapped-only hooks into `wrapped/hooks/`.

## Release & outreach

- Outreach: Instagram launch post for Crater Wrapped (personal account, small carousel)
- Add `web-ext sign` to CI for AMO; uploads to Chrome Web Store and AMO are still manual (`docs/releasing.md`).
- 2–4 weeks of daily use with a few friends who dig.

## Backlog (roughly by value)

