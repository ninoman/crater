#!/usr/bin/env bash
# Opens Chrome for Testing with this worktree's dist/ loaded unpacked.
# Branded Chrome ignores --load-extension, so we use Playwright's Chrome for Testing.
# The profile lives outside the repo so the Bandcamp login survives rebuilds and worktrees.
# The debug port lets a local agent drive the browser; use this profile for testing only.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
profile="${CRATER_PROFILE:-$HOME/.cache/crater-chrome}"
port="${CRATER_DEBUG_PORT:-9222}"
chrome="$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac*/"Google Chrome for Testing.app" 2>/dev/null | sort -V | tail -1)"

[[ -n "$chrome" ]] || { echo "Chrome for Testing not found; run: npx playwright install chromium" >&2; exit 1; }
[[ -f "$root/dist/manifest.json" ]] || { echo "No dist/manifest.json; run pnpm dev or pnpm build:dev first" >&2; exit 1; }
# Without the dev key Chrome derives the ID from the folder, so each worktree gets an empty database.
grep -q '"key"' "$root/dist/manifest.json" || { echo "dist/ has no dev key; rebuild with pnpm dev or pnpm build:dev" >&2; exit 1; }
echo "Crater dev extension ID: gdjifgkhimjnmlpbbinaheklhhdmmdla (see src/devKey.ts)"
# Chrome keeps the last worker script in this cache and runs it again on start when the version
# is unchanged, even after dist/ was rebuilt. Clearing it makes the worker load this dist.
rm -rf "$profile/Default/Service Worker"

exec "$chrome/Contents/MacOS/Google Chrome for Testing" \
  --user-data-dir="$profile" \
  --remote-debugging-port="$port" \
  --load-extension="$root/dist" \
  --disable-extensions-except="$root/dist" \
  --no-first-run --no-default-browser-check \
  "${@:-https://bandcamp.com/login}"
