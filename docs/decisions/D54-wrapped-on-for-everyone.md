# D54. Turn Wrapped on for everyone

Decided 2026-12-08 by the maintainer, in the coordinator session, after 0.29.0 (D52, D53) was cut with Wrapped still behind `?wrapped=1`. Roadmap: *Crater Wrapped: turn on for everyone (drop the `?wrapped=1` gate) in a later release (D49)*.

## What the maintainer said

Asked "Should the next release turn Wrapped on for everyone?", the maintainer chose:

> "Drop gate now (Recommended)"

## The rule

- **The next release drops the `?wrapped=1` gate** (reverses D49's last point). Wrapped's ways in show to every user in season (December to 31 January, D52), with no flag.
- The maintainer previews the change in the test browser before it ships.
