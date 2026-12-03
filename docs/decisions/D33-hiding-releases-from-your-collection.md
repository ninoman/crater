# D33. Hiding releases from your collection


Decided and built 2026-11-29; tried live 2026-11-30. Code: `bandcamp/collectionHide.ts`, `ownerPost.ts`, `requests.ts` (`hideCollectionItemRequest`), `hooks/useCollectionHide.ts`, `background/itemListHandlers.ts` (`setCollectionHidden`), `content/itemList/ItemCard.tsx`. Hidden releases now stay yours and get a list of their own, with unhide: §35 replaces the parts below marked *superseded*.

## Why

The collection takeover (§24) hides Bandcamp's own cards, and with them each card's "hide album" / "hide track" link (`.bottom-owner-controls .hide-item a`). Users with Crater on couldn't hide anything. Not to be confused with Crater's own *Hide* on recommendations (§22), which never touches Bandcamp.

## How Bandcamp does it

Read 2026-11-29 from its public scripts (`collection_owner-*.js`, `hideUnhideItem`; `global_foot2-*.js`, `Crumb.ajax`):

- `POST https://bandcamp.com/api/collectionowner/1/hide_unhide_item`, JSON: `{fan_id, item_type, item_id, action: "hide", collection_index: null, crumb}`. `Crumb.ajax` with JSON puts the crumb inside the body; it comes from the fan page's `data-crumbs` under the endpoint's path (present in `me-fan-page.html`).
- `item_id` is the entry's id, the same one the reorder sends (§29). Gifts add `gift_ids`; we don't hide gifts.
- Success answers `ok: true`. An expired crumb answers `{error: "invalid_crumb", crumb}` and is retried twice with the new one.

## What we do

- **A "hide" button on each collection card** (not the wishlist), labelled "Hide *artist – title* from your collection". The card goes at once; the worker reads your fan page signed in for the crumb, posts, and on `ok` records the move here. A failure puts the card back and says why. No confirm, like Bandcamp's link. *Superseded by §35:* it no longer drops the release from your collection here, and unhide is ours now.
- **`item_type`** is `album` or `track` from the itemKey. **Unverified:** what Bandcamp expects for a physical package purchase.
- **`item_id`** comes from the stored collection order, else the release id (the same for albums and tracks, §29).
- **The collection skips hidden entries.** `collection_items` items carry `hidden` (null in every fixture; Bandcamp sets 1). `parseCollectionPage` drops entries with it set from both items and order, as Bandcamp's own grid does, but still pages on from their tokens. **Unverified:** whether the owner's `collection_items` returns hidden entries at all. The hidden list keeps them (§35).
- **Session Origin rule** (§28) covers the endpoint too, with `X-Requested-With` like the others.
- *Superseded by §35:* tags on a hidden release stay, since it stays yours.
