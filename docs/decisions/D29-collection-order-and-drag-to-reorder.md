# D29. Collection order and drag to reorder


Decided and built 2026-11-13. Code: `bandcamp/collectionReorder.ts`, `db/collectionOrder.ts` (pure), `db/repo/collectionOrder.ts`, `background/syncMe.ts`, `hooks/useCollectionReorder.ts`, `ui/useSortableGrid.ts`, `ui/sortableGrid.ts` (pure), `ui/SortableCardGrid.tsx`, `ui/DragHandle.tsx`, `ui/Toast.tsx`, schema v22. Tested on fixtures and in jsdom; **not yet tried on a live account**.

## Why

Users reported that our collection tab ignored the order they set on Bandcamp. Bandcamp keeps that order on its server, and `collection_items` pages in it (`token` is the sort key). We threw it away by sorting on the purchase date (§24).

## How Bandcamp does it

Read 2026-11-13 from its public scripts (`collection_owner-*.js`, `global_foot2-*.js`) and stylesheet (`collection_owner-*.css`):

- **Only your own main collection** sorts (`ol.collection-grid.editable`, `is_own_collection && is_main_collection`). The wishlist doesn't.
- **jQuery UI sortable:** `handle: ".drag-thumb"`, `tolerance: "pointer"`, `revert: 100`, `opacity: .75`, `placeholder: "placeholder"`, `scrollSensitivity: 100`, `scrollSpeed: 60`. The handle is a 29 px white box with a blue edge in the card's top-right corner, shown on hover. The placeholder is a dark translucent box with a dashed blue outline.
- **Saving:** 3 s after the last drop, `Crumb.ajax` POSTs `/collection_reorder_cb` with `fan_id` and `ids` (jQuery's form encoding: `ids[]` repeated) holding every entry's `data-itemid` (`item_id`) in the new order, plus `crumb`. An expired crumb answers `{error: "invalid_crumb", crumb}` and is retried twice with the new one. Meanwhile "saving collection order…" shows bottom-left and leaving the page asks first.
- **Over 1,000 items** it refuses: "Sorting is not supported on collections over 1000 items."

## What we do

- **The order is stored apart from ownership**, in `collectionOrder` (one record per fan): every entry's `item_id` and release, subscriptions included (release null), so a reorder can send them all back. Packing it into `fanOwnership` (§27) would have changed every fan's record for something only you have.
- **Sync:** a full sync stores the whole order. An incremental sync puts the pages it read on top and keeps the rest (`mergeTopOfOrder`); it also keeps the all-known page it stops at, so a release moved into the top page counts. With no stored order the collection syncs in full, so existing users get one on their next sync. `item_id` is optional in the schema, falling back to `tralbum_id` (the same for albums and tracks), so a change to it can't stop scans.
- **Listing:** `listOwnedItems` sorts the collection by the stored order, with anything it doesn't know yet first, newest first. The wishlist stays newest first.
- **No "open in a new tab" button** on wishlist and collection cards any more (removed 2026-11-13): the handle took its corner, and the title links to the release.
- **Reordering:** each card gets Bandcamp's handle. Drag it, or focus it and press Space, move with the arrow keys (Home/End too), and Space again; Escape puts it back. The list shows the new order at once; 3 s after the last drop the worker reads your fan page signed in for the crumb and posts every entry, the moved releases in their new order and subscriptions in their places (`reorderEntries`). Releases gone from your collection since the last full sync aren't sent. Only on success is the order stored. A failure puts the list back and says why. "Saving collection order…" shows bottom-left meanwhile, and leaving the page asks first.
- **No handles** while a filter or search hides part of the list (a drop's place among hidden releases means nothing), while the first sync is still reading the collection, or over 1,000 items (a note says why). The worker refuses those too.
- **Paging:** the grid renders 120 cards at a time (§24). A drop orders the rendered ones; the rest keep their order after them. Scrolling to the bottom while dragging loads the next page as usual.
- **Our own sortable, not a library.** Adding dnd-kit was blocked in the session that built this, and a small hook could match jQuery UI's feel exactly: cards jump rather than slide, the copy follows the pointer at 75%, and settles in 100 ms. It's split into pure geometry (`sortableGrid.ts`) and the hook.
- **Session Origin rule** (§28) now covers `collection_reorder_cb` too.
