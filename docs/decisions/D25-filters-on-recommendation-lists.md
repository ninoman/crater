# D25. Filters on recommendation lists (removed)


Built and removed on 2026-10-24. A filter bar (genre, release year, name your price, physical edition, near me) on For you, Also bought and Crate mates' latest, with a "Your place" setting, facts read from collection rows and release pages, and a v17 upgrade that filled in followed bands' locations. It took a row on lists meant for browsing, and filled the parsers and the schema with facts nothing else used.

- v17 stays declared, as released versions must, but no longer fills anything in. Facts already written to `items` (`year`, `nyp`, `physical`) and `bands` (`genre`, `location`) are left as unread fields: rewriting every item would make the upgrade take minutes (§19), and a rescan writes each row afresh.
- If filters come back, start from the commits of that day (`feat(filters)`), and from the notes there on what Bandcamp sends: `band_location` is null logged out, and "name your price" isn't "free".
