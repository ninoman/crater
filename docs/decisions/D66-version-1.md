# D66. Crater goes 1.0

Decided 2026-12-17. Release process: release-please, `Release-As: 1.0.0` footer on the commit that makes the release.

The maintainer: "also I think its time to go v1 instead of beta, what you think?" The coordinator proposed going 1.0 now; the maintainer answered "yes".

- **Crater leaves 0.x and releases as 1.0.0.** The 1.0.0 release PR is opened by release-please from the `Release-As: 1.0.0` footer and merged by the maintainer.
- **From 1.0.0 on, release-please bumps the major version on breaking changes.** For Crater a breaking change is one of: a database migration that drops user data, a reset of saved settings, or removing a user-facing feature.
- `feat` bumps the minor version and `fix` the patch.
