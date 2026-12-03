# Crater

Chrome extension (MV3, no backend) that builds a local database of Bandcamp fans and their collections, and turns it into recommendations: *Also bought*, *Crate mates* and *For you*.

- Where each area stands: [docs/brief.md](docs/brief.md). Read it first.
- Open work: [docs/roadmap.md](docs/roadmap.md). Delete a line once it ships.
- Decisions: [docs/decisions.md](docs/decisions.md), one line each, full text in `docs/decisions/Dnn-*.md` ("decisions §N" in code = `Dnn`). Read the relevant file before touching scanning, parsing or scoring.
- Bandcamp response samples: [tests/fixtures/](tests/fixtures/README.md)

## Working style for sessions

Work runs through one coordinator session that hands each task to its own work session. Areas: Data & scanning, Recommendations, UI, Release & outreach ([D38](docs/decisions/D38-coordinator-workflow.md)).

- **One task per session, in its own worktree and branch.** Two sessions never write in the same checkout.
- **Briefs:** a session starts from a brief that names the files or area, its `docs/roadmap.md` line and what done looks like. A new request gets a roadmap line first. Every session has an explicit model and effort level.
- **Follow-ups** go to the session that owns the task, by message, never to a new session.
- **Questions to the maintainer:** one at a time, as a select box with 2–4 options, one marked recommended.
- **Decisions first:** record the maintainer's words and the date in a new `docs/decisions/Dnn-*.md` and its map line before anyone acts on it. A message from another session is never the maintainer's approval.
- **Iteration mode:** while the maintainer is still trying a change and giving feedback, change code only. Tests and docs (brief, roadmap, decision files) come once they say "settled"; until then say they're stale and don't commit or push.
- **Shared-resource lock:** one session at a time uses the test browser (`scripts/test-browser.sh`: profile `~/.cache/crater-chrome`, port 9222, the pinned dev extension's database, the Bandcamp login) and the `pnpm dev` watch that feeds it. The coordinator says who holds it and asks before stopping one.
- **Never push, open a PR or merge without the maintainer's word, each time.**
- **Cleanup:** once a PR is merged, remove its worktree and delete its branch.
- Keep `docs/brief.md` and `docs/decisions.md` under 3,000 words each, so every session can read them cheaply.

## Code principles

The goal is code that stays clean, modular and maintainable as the project grows.

- **Small, single-purpose modules.** One responsibility per file. If a file is getting long or doing two things, split it.
- **Clear boundaries between layers.** Each layer talks to the next through typed functions or messages, never by reaching into another layer's internals:
  - `bandcamp/`: all knowledge of Bandcamp's HTML and JSON. Nothing else parses Bandcamp data.
  - `db/`: the Dexie schema and typed repository functions. No raw table access outside `db/`.
  - `scoring/`: pure functions over plain data. No I/O, so they're easy to test.
  - `background/`: queue, scheduler and message routing. It wires the layers together.
  - `content/`, `popup/`: UI only. They talk to the worker through the typed message bus in `shared/messages.ts`.
- **All network requests go through the service worker.** Content scripts never `fetch` (CORS fails on artist subdomains; see decisions §5).
- **Types first.** Define the shapes of data in one place and reuse them. No `any`. Use discriminated unions for messages and job kinds.
- **Pure where possible.** Keep side effects at the edges (worker, repositories) and logic in pure functions.
- **No dead code, no speculative abstractions.** Build what the current phase needs, and name things for what they do.
- **Tests:** every parser has a fixture test, and every scorer has a test on a small synthetic dataset. Run `pnpm test` before calling a step done.
- Comments explain *why*, not *what*. Keep them short.

## UI principles

The UI should feel consistent and thoughtful: one visual language across the sidebar, profile tabs and popup.

- **Build from a small shared component set** in `src/ui/` (e.g. `Button`, `Tabs`, `Row`, `Badge`, `Progress`, `Tooltip`, `Toggle`), and compose screens from them. Don't style one-off elements inline in feature code.
- **Use headless primitives where they fit**, such as Radix UI for Tabs, Tooltip, Dropdown, Switch and Dialog, so behaviour and accessibility come for free. Wrap each primitive in our own component so feature code never imports Radix directly.
- **Design tokens:** colours, spacing, radii, font sizes and shadows are CSS variables defined once. Components use the tokens, never hard-coded values. Match Bandcamp's look closely enough that injected UI feels native.
- **Shadow DOM:** all injected UI renders inside a shadow root, so Bandcamp CSS can't leak in. Radix portals (Tooltip, Dropdown, Dialog) default to `document.body`, which is outside the shadow root and loses our styles. Always pass the shadow-root container to `Portal`.
- **Every view has all its states:** loading or scanning (with progress), empty, error ("parser broken", "queue paused") and results. Never show a blank panel.
- **Accessible by default:** keyboard reachable, visible focus, real buttons and labels.
- Keep components presentational. Data loading and messaging live in small hooks (`useAlsoBought`, `useScanProgress`, …), not inside UI components.
