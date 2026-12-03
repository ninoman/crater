# D35. Hidden items and gifts given as sub-tabs of the collection


Decided and built 2026-11-30. Code: `bandcamp/collection.ts`, `requests.ts` (`collectionListRequest`), `background/syncMe.ts` (`syncOwnerList`), `db/repo/collectionOrder.ts` (`getOwnerList`, `putOwnerList`, `moveHiddenEntries`), `db/repo/itemLists.ts` (`listEntryItems`, `pruneItemData`), `background/itemListHandlers.ts` (`listItems`, `setCollectionHidden`), `hooks/useCollectionHide.ts`, `content/itemList/ItemListApp.tsx`, `lists.ts`, `takeOverItemList.ts`. Tried live; unhide tried only with the request blocked.

## Why

Bandcamp's "gifts given" and "hidden items" links open its own paged sections below the items. Under our full list they opened tens of thousands of pixels down, and their cards had none of Crater's tools: no tags, no selection, no filters.

## How Bandcamp does it

Read 2026-11-30 from `fan_2017-*.js` (`getItems`) and live answers:

- **`POST /api/fancollection/1/hidden_items`** and **`/gifts_given_items`**, the same body and item shape as `collection_items`. Gifts given answers "missing key dupe_gift_ids" without `dupe_gift_ids` (we send `[]`). Paging past a gift sends `older_than_is_gift: true`.
- **Gift items** carry `gift_id` and `gift_recipient_name`; they have no download link.
- **Hidden items** carry `hidden: 1` and can include hidden gifts. The fan page's `hidden_data` and `gifts_given_data` give the counts.
- **Unhide** is the hide post (§33) with `action: "unhide"`. Hiding a gift sends `gift_ids` too.

## What we do

- **Sub-tabs in the collection tab:** "visible N · hidden items N · gifts given N" (Radix tabs). Each is a full Crater list: search, tag filters, selection, bulk tagging, preview, card parts (§34). Only "visible" stands in for Bandcamp's list and can be reordered. Bandcamp's own links and sections are hidden while ours stand in.
- **Sync:** after the collection, both lists are read whole on every sync (they're short), stored beside the order (`collectionOrder.hidden`, `.giftsGiven`; no schema version, the fields aren't indexed). A failure leaves them as they were and doesn't fail the sync.
- **Hidden releases stay yours:** they keep their `collection` ownership row, so recommendations still leave them out and crate mates still count them. The visible list leaves them out by the stored hidden list. Hidden gifts don't count as yours.
- **Gifts you gave aren't yours:** no ownership row, so they count for nothing in scoring. Their items are stored for the cards, and their tags survive the full sync's prune while they're in the list. Cards say "gift to *name*" and "given *date*", with no note and no hide.
- **Hide and unhide** move the card between the two lists and update both counts at once, before Bandcamp answers (`withMoves`); a refusal moves it back and says why. On `ok` the worker moves the stored entries to the top of the other list (`moveHiddenEntries`), and the next sync reads Bandcamp's own order.
- **Not done:** hiding or unhiding a gift (needs its `gift_ids`).
