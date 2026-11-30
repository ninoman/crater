# Releasing

Releases are driven by [release-please](https://github.com/googleapis/release-please) from Conventional Commits on `main` ([workflow](../.github/workflows/release.yml)).

1. Push `feat:` / `fix:` commits to `main` as usual. release-please keeps a release PR open that bumps `package.json` and updates `CHANGELOG.md`.
2. Merge the release PR when you want to ship. That tags `vX.Y.Z` and creates a GitHub release.
3. The `publish` job then lints, tests and builds, and attaches three zips to the GitHub release: Chrome, Firefox (`-firefox`) and the source (`-source`).
4. Download that zip and upload it in the [developer dashboard](https://chrome.google.com/webstore/devconsole): Crater → Package → Upload new package, then Submit for review. The store publishes it once review passes.

The upload stays manual on purpose: the Web Store API needs a Google OAuth client and refresh token, which isn't worth it for a step that takes a minute.

The manifest reads its version from `package.json`, so there is nothing else to bump.

- `feat` bumps minor, `fix` bumps patch. While we're below 1.0, a breaking change (`feat!:` or `BREAKING CHANGE:`) also bumps minor.
- Never use pre-release versions such as `0.2.0-beta.1`. Chrome only accepts 1–4 dot-separated integers.
- Commits before `bootstrap-sha` in [release-please-config.json](../release-please-config.json) are treated as already released as 0.1.0.

### Firefox (AMO)

Upload `crater-vX.Y.Z-firefox.zip` in the [AMO developer hub](https://addons.mozilla.org/developers/): Crater → Upload new version. When it asks for source code, upload `crater-vX.Y.Z-source.zip` and paste these build steps:

```
pnpm install --frozen-lockfile
pnpm build:firefox   # output in dist-firefox/
```

Before the first upload, check that `crater@ninoman` in `src/manifest.ts` is the Gecko ID you want: AMO ties the listing to it for good (decisions §26). Automating this with `web-ext sign` needs AMO API keys as repository secrets; it's on the roadmap, not done.

To try a build locally: `pnpm build:firefox && pnpm start:firefox`.

## Dev extension ID

Chrome gives an unpacked extension without a `key` an ID derived from its folder, so each worktree's `dist/` would load as a new extension with an empty database. `pnpm dev` and `pnpm build:dev` set `CRATER_DEV_KEY=1`, which adds the public key in `src/devKey.ts` to the Chrome manifest. Every dev build then has the ID `gdjifgkhimjnmlpbbinaheklhhdmmdla`; check it in `chrome://extensions`. `scripts/test-browser.sh` refuses a `dist/` without the key.

The key is dev-only. `pnpm build`, `pnpm build:firefox`, `pnpm release:build` and the release workflow never set the flag: the Web Store assigns the release ID, and Firefox has its own Gecko ID. The private key lives at `~/.config/crater/dev-key.pem`, outside the repo; building doesn't need it.

**Moving an existing database (once).** In the old build's popup, open the Data tab and export a full backup. Rebuild with `pnpm dev` or `pnpm build:dev`, reload the test browser, and import that backup in the new build's Data tab (Import replaces everything in the new build).

## One-time setup

- **Actions permission.** In GitHub → Settings → Actions → General, enable *Allow GitHub Actions to create and approve pull requests*, or release-please can't open its PR.
- **Pages source.** In GitHub → Settings → Pages, set *Source* to *GitHub Actions*, so only `site/` is published ([workflow](../.github/workflows/pages.yml)). Deploying from the `/docs` branch folder would publish these internal notes.

## Quick patch: Bandcamp broke a parser

Symptoms: the sidebar shows "parser broken", or a scan fails with a `ParserError`. Ask the user to press **Try again** on the notice first: if the retried job parses, it was a passing glitch and the notice goes. If it stays, ask for **Copy diagnostics**.

1. Diff the live responses against the saved fixtures with `pnpm fixtures:refresh`. It captures fresh copies into `tests/fixtures/.fresh/` and prints which keys were added, removed or changed type, and which parser now rejects the body. Saved fixtures are untouched.
2. Update the zod schema and the parser in `src/bandcamp/`. Bandcamp knowledge stays in that folder only.
3. Adopt the new samples with `pnpm fixtures:refresh --write` (or name single files) and review the fixture diff. Logged-in fixtures aren't refreshed by the script: recapture those by hand per `tests/fixtures/README.md`.
4. Update the fixture tests to cover the new shape, then `pnpm test`.
5. Commit as `fix: …` (for example `fix: parse the new supporters payload`) and push to `main`.
6. Merge the release PR, then upload the zip from the GitHub release in the developer dashboard. The store review usually takes hours to days; users on the old version stay broken until it's approved and Chrome auto-updates.
