# Roadmap: open work

Open work only, by area. When something ships, delete its line here (history lives in git, CHANGELOG.md and `docs/decisions/`). A new request gets a line here before a session starts on it. Areas are defined in [D38](decisions/D38-coordinator-workflow.md).

## Data & scanning

- Dogfood a full sync and scan in Firefox (D26).

## Recommendations

- Tune weights and thresholds from real use: lift cap, label-cluster limits, K (D06, D07).

## UI

- Live check of features built and tested only on fixtures. Each decision file says what was not yet tried: D15 (badges on Discover and the feed), D28 (cart and heart on custom domains), D30 (comeback nudge), D31 (tags off), D32 (previews past the intro), D37 (tags in the release sidebar, whether Bandcamp answers a scripted click). Needs the test-browser lock.

## Release & outreach

- Add `web-ext sign` to CI for AMO; uploads to Chrome Web Store and AMO are still manual (`docs/releasing.md`).
- 2–4 weeks of daily use with a few friends who dig.

## Backlog (roughly by value)

- Export picks as M3U-style text for DJ library tools (CSV export already exists, D24).
