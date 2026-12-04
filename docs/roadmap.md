# Roadmap: open work

Open work only, by area. When something ships, delete its line here (history lives in git, CHANGELOG.md and `docs/decisions/`). A new request gets a line here before a session starts on it. Areas are defined in [D38](decisions/D38-coordinator-workflow.md).

## Data & scanning

- Dogfood a full sync and scan in Firefox (D26).

## Recommendations

- Tune weights and thresholds from real use: lift cap, label-cluster limits, K (D06, D07).

## UI

## Release & outreach

- Add `web-ext sign` to CI for AMO; uploads to Chrome Web Store and AMO are still manual (`docs/releasing.md`).
- 2–4 weeks of daily use with a few friends who dig.

## Backlog (roughly by value)

- Export picks as M3U-style text for DJ library tools (CSV export already exists, D24).
- Cart: check on a live page that the add now sends `minimum_price_nonzero` (spacelab "Dusk Illusions" £4, was 9) and that `tralbum_details` `price` (custom domains) is the asking price too, not a floor.
