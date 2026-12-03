# D38. Coordinator workflow

Decided 2026-12-03 by the maintainer, answering select boxes during setup. Working rules are in CLAUDE.md, *Working style for sessions*.

| Question | Maintainer's answer |
| --- | --- |
| Areas | "4 areas": Data & scanning (`bandcamp/`, `db/`, `background/` scanner and queue) · Recommendations (`scoring/`, `background/recommend/`, `tests/eval/`) · UI (`content/`, `popup/`, `ui/`, `hooks/`) · Release & outreach (manifest, CI, release-please, store and AMO listings, `site/`, `docs/social/`) |
| Shared resources | "Test browser only": one lock covering the test browser (profile `~/.cache/crater-chrome`, debug port 9222, the pinned dev extension's database, the Bandcamp login) and `pnpm dev` watch, which feeds it |
| Decisions file | "Split, keep numbers": each § of the old `docs/decisions.md` moved verbatim to `docs/decisions/Dnn-*.md` (§N = Dnn); `docs/decisions.md` is now a one-line map. Code refs "decisions §N" stay as they are |
| Roadmap | "Replace with open-only": `docs/roadmap.md` lists open work by area; `ROADMAP.md` removed (history is in git, CHANGELOG and decisions) |
