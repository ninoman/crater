# D20. Crate mates


Decided and built 2026-10-22. Code: `TABLES_RENAMED` and v13 in `src/db/schema.ts`, `src/db/renameTables.ts`, `RENAMED_SETTINGS` in `src/shared/settings.ts`.

- **The name.** The fan leaderboard was called *Taste twins*, the name of another Bandcamp extension. It is now *Crate mates*, in the UI, the docs and the code (`crateMate…`). The profile tab's hash is `#crate-mates`.
- **Stored names follow.** Schema v13 creates `crateMates` and `latelyCrateMates`, copies the rows of the old `twins` and `latelyTwins` tables and drops them in the same upgrade (Dexie deletes removed tables after the upgrade runs). Older versions in the schema keep the names they shipped with.
- **Older backups.** A backup made before v13 names the old tables, and dexie-export-import can't import a table the database doesn't have. Importing (and restoring a snapshot) first streams the JSON through `renameTables`, which rewrites only the two places the format names a table: `{"name":…,"schema":` in the header and `{"tableName":…,"inbound":` before each table's rows. Row values can't match, since quotes inside strings are escaped. The v11 golden backup still has the old names, so the golden tests cover both the upgrade and the import.
- **Settings.** `topTwinsK` and `latelyRescanTwins` became `topCrateMatesK` and `latelyRescanCrateMates`. Saved values under the old keys are read as the new ones, and the next save writes only the new keys.
