# D24. Wishlist and collection tools


Decided and built 2026-10-24. Roadmap: *Wishlist and collection tools*. Code: `src/content/itemList/` (the takeover, generalised from §14), `src/shared/csv.ts`, `exportCsv.ts`, `src/scoring/wishlistCrateMates.ts`, `db/repo/itemLists.ts`, `src/popup/CsvExport.tsx`. Tested on the fixtures (jsdom); **not yet tried on the live tabs** with Bandcamp's own JS running.

## One takeover for both tabs

- **Generalised, not copied.** `content/wishlist/` became `content/itemList/`. A `ListConfig` (`lists.ts`: `WISHLIST`, `COLLECTION`) holds what differs: Bandcamp's grid and items selectors, the noun in our text, the sync step and count that say the list is complete. Takeover, lazy opening, `showBandcampList` fallback, `syncEmpty.ts`, grid, card, filter bar, tags and bulk bar are the same code. `listWishlist` became `listItems { source }`, `WishlistItem` became `ListedItem`.
- **The collection tab's DOM differs a little, and `me-fan-page.html` already shows it** (no new fixture; the page is the logged-in capture, and a fresh one would need a login). `#collection-grid` is `active` when the page loads, so the takeover happens at once, not on a click. `#collection-items` holds the first 20 items already rendered in `ol.collection-grid.editable`, then a second, empty `ol.collection-grid`, then `.expand-container`. All are direct children, so the same rule hides them (`FAN_PAGE_DOM.itemsNativeList`, `itemsExpand`), and our slot goes before the first `ol`. Bandcamp's own search box is hidden while ours stands in (see *No sort*).
- **Same fallbacks as the wishlist:** Bandcamp's list comes back while the worker is unreachable or while our list is empty and the sync hasn't finished, failed, or hasn't seen you log in.
- **Big collections:** 120 cards at a time with "Show more", filters over the whole list. A heavy user's collection is thousands of rows over the message bus (about 400 bytes each); not measured on a real account yet.
- **Tags apply to collection items too**, the same pool (§14). Since §33, `getItemTags` answers for owned items as well, so a release page shows their tags.
- **Tags, notes and ratings now survive a purchase.** Before, the wishlist sync dropped the tags of anything that left the wishlist (§14). A full sync now prunes at its end (`pruneItemData`), after both lists: tags and notes of items in neither list go, prices of items off the wishlist go. A bought item keeps its tags and note. A hidden wishlist leaves its rows, so it keeps them as before.

## No sort (removed 2026-10-24)

- A sort menu (added, artist, label, price, crate mates who own it, buy next) shipped and came out the same day: it crowded the toolbar for little use. Cards are newest first, as the worker sends them.
- **Crate mates who own it** stays as a line on wishlist cards and a CSV column: `scoring/wishlistCrateMates.ts` counts how many of your top K crate mates (`topCrateMatesK`, same as For you) hold each wishlist item's matchKey, over their `fanMatches` lists (`getPurchaseLists`). Wishlist only: you own what's in your collection.
- The search also looks in the label. It's the only search on the tab: Bandcamp's own box (`#wishlist-search`, `#collection-search`) only searches its hidden pages, so the takeover hides it too.

## No notes, ratings or prices (removed 2026-10-24)

- Private notes with 1–5 ratings on cards, and wishlist prices read by the sync, shipped and came out the same day. Schema v18 drops their tables (`itemNotes`, `itemPrices`, added in v16). A full backup from v16 or v17 still restores: `TABLES_DROPPED` names the two, and the import skips them unread (`skipTables`).
- **Tags backup file:** written as version 2 again. Version 3 files, which carried a `notes` list, still import; the notes are ignored.
- **Tags survive a purchase**, which came with this work and stays: a full sync prunes at its end (`pruneItemData`), after both lists, so only tags of items in neither list go.

## CSV export

- **Pure serializer** in `shared/csv.ts`: UTF-8 with a byte order mark (so Excel opens accents right), CRLF, RFC 4180 quoting. Text that starts with `=`, `+`, `-`, `@`, tab or carriage return gets a leading apostrophe, so a hostile title can't run as a formula; numbers aren't touched.
- **Row shapes** in `shared/exportCsv.ts`. Wishlist: artist, title, label, URL, added (ISO date), crate mates who own it, tags. Collection: the same without crate mates, with the purchase date. For you: rank, artist, title, label, URL, owned by your top crate mates, owners on Bandcamp, best crate mate rank, newest crate mate purchase, who you follow behind it. Tags are names, joined with "; ".
- **From the popup's Settings tab** ("CSV export"): Wishlist, Collection, For you, with a menu for which For you picks (All time, Fresh, Deep cuts). The popup can't see the profile tab's current mode, so it asks. It reads through the existing `listItems`, `listTags` and `getForYou` messages (no new one) and saves through a blob URL (`hooks/saveFile.ts`, now shared with the two backups). An empty list says so instead of saving an empty file. M3U export was dropped from the backlog by the maintainer on 2026-12-07 (low value: picks aren't local files, and Bandcamp stream URLs expire).

## Heard on cards (merged 2026-10-24)

- **Removed 2026-11-03.** Wishlist and collection cards no longer show `HeardBadge` or a dimmed cover, and `listItems` no longer answers `heard`. A greyed-out card read as "done with this", which is wrong for releases you own or still want to buy.
- A card's preview still marks the release heard in the worker after 30 s, as every preview does, so the recommendation lists see it.
