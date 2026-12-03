# D14. Wishlist tags


Decided and built 2026-10-22. Roadmap: *Wishlist tags*. Code (renamed and generalised by §22): `src/content/itemList/`, `db/repo/itemLists.ts`, `background/itemListHandlers.ts`, `src/content/release/WishlistItemTags.tsx`. Tested on the fixtures (jsdom); not yet tried on the live wishlist tab.

The same tags as §8, on the releases in your wishlist, with the same filter (all / any, plus a search over artist and title), bulk tagging and backup.

## Data

- **One tag pool.** Followings and wishlist items share the `tags` table, so "dub" on an artist and on a release is one tag, with one colour. Deleting a tag takes it off both, in one transaction.
- **Schema v9 (additive):** `itemTags: 'itemKey, *tagIds'`, one `{ itemKey, tagIds }` row per tagged item. Not on `items`, which every scan rewrites, and not on `ownership`, whose wishlist row is overwritten when you buy the item. `TABLES_ADDED` lists it at 9, so a v8 full backup still restores.
- **What's in your wishlist** is your `ownership` rows with `source: 'wishlist'` (§4). `listOwnedItems` (was `listWishlist`) joins them with `items` for the release and `itemTags` for the tags, newest wishlisted first. `getItemTags` answers null for an item that isn't in your wishlist, so a release page you haven't wishlisted shows nothing.
- **Sync keeps tags.** A sync rewriting an item or its ownership row leaves `itemTags` alone. A **full** wishlist sync deletes the tags of items that left the wishlist, removed or bought, like unfollowed accounts losing theirs (§8). A hidden wishlist answers an error and returns early, so it keeps them. Until the next full sync, a bought item's tags just sit unused.
- **Backup:** the tags file is version 2, with an `items` list next to `assignments` in every tag. Version 1 files still import (no items). Import skips items not in your wishlist, as it skips accounts you no longer follow.

## UI: Bandcamp's wishlist tab, modified

- **Why take it over:** like the following tab, Bandcamp renders the wishlist 20 items at a time behind "view all", so a filter over what's loaded would be wrong.
- **Markup:** on your own page, `#wishlist-grid` holds `#wishlist-items` with an empty `ol.collection-grid` and `.expand-container` ("view all N items"); Bandcamp's JS fills the list when the tab opens. `#wishlist-grid` gets `active` while open, like every grid (me-fan-page.html). Selectors live in `FAN_PAGE_DOM`.
- **All ours, in one shadow root.** Following cards had to stay light DOM for Bandcamp's follow handler (§8). Wishlist rows don't need any Bandcamp handler, so the whole list is our own `Card`s in a grid, inside one shadow root placed before Bandcamp's hidden list. No Bandcamp markup is copied, so its delegated handlers on collection items can't misfire on ours. The cost: no heart button to un-wishlist from the list; do that on the release page.
- **Lazy takeover:** the list is taken over the first time the tab opens, then stays mounted, filters and selection included. Bandcamp's own list comes back while ours can't stand in (worker unreachable, or empty and the sync hasn't finished, has failed, or hasn't seen you log in). The same rules as §8, from the shared `syncEmpty.ts`.
- **Grid, like Bandcamp's own:** `CardGrid` of `Card`s, `auto-fill` columns of at least 180px. We first built rows; a grid keeps the wishlist looking like the rest of Bandcamp's fan page.
- **Each card:** big playable cover (our own preview player, one open at a time) with a select box top-left, then the title linking to the release, artist and "added 3 Oct 2026", then the tags and "+ tag". An open preview plays in a player docked at the bottom of the window, like Bandcamp's own list player, with the bulk bar stacked above it in one `Dock`. Filtering re-renders the list rather than hiding cards, since no Bandcamp state lives in them.
- **Shared with the following tab:** `TagEditor`, `FilterControls`, `BulkBar`, the tag-bar CSS, `tagActions.ts` (`followTagHandlers`, `itemTagHandlers`) and the pure `tagFilter.ts`, which works over any rows through key, tags and text accessors.
- **Release pages:** when the release is in your wishlist, the sidebar shows "In your wishlist" with its tags and "+ tag", under the artist's tags (§8). Only the exact item: wishlisting an album doesn't tag its track pages.
- **Gap:** Bandcamp's own wishlist search box (`#wishlist-controls`) is left as it is and searches Bandcamp's list, not ours.
- **During a sync** (changed 2026-10-23): the wishlist is fetched first and saved page by page, so the tab shows what's in as soon as it has anything, with "Still syncing your wishlist: N releases so far" while the sync is on that step. The sync status says which list it's fetching (`activity.step`: wishlist, then following, then collection). While the tab is open it polls the sync status every second and reloads the list only when `wishlisted` changes (`useSyncReload`), so a 2,000-item wishlist reloads about 20 times, once per page. Before, it waited for the whole sync, collection included, which on a big collection took minutes.
- **Big wishlists** (2026-10-23): cards render 120 at a time; "Show more" fires by itself 800px before it scrolls into view and stays as a button for keyboards. Filters and search still run over the whole list. A reload keeps the objects of unchanged items (`reuseUnchanged`), so the memoised cards that didn't change skip rendering. Measured in jsdom with 2,000 items: first render 2.4 s → 0.4 s (58k → 3.5k elements), a reload 0.75 s → 0.07 s.
