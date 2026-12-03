# D34. Collection cards keep Bandcamp's card parts


Decided and built 2026-11-30. Code: `bandcamp/collection.ts` (`toEntryCard`), `collectionEdit.ts`, `collectors.ts`, `ownerPost.ts`, `background/itemListHandlers.ts` (`editCollectionNote`, `getCollectors`), `db/collectionOrder.ts` (`withNote`), `hooks/useCollectionNote.ts`, `hooks/useCollectors.ts`, `content/itemList/CollectionCardDetails.tsx`, `NoteEditor.tsx`, `CollectorsList.tsx`, `ui/TextArea.tsx`. Tried live for display, the editor and the collectors list; **saving a note not yet tried on a live account**.

## Why

The collection takeover (§24) hides Bandcamp's own cards, and with them everything they offer beyond the release: the download link, your note ("Why do you love this album?") with its favourite-track picker, the featured track, and "appears in N other collections". Users lost those by turning Crater on. We rebuild each part in our card rather than show Bandcamp's markup, so tags, filters and selection keep working.

## How Bandcamp does it

Read 2026-11-30 from `collection_items` answers on your own page and `collection_owner-*.js`:

- **The owner's `collection_items`** carries per item `why`, `featured_track`, `featured_track_title`, `featured_track_is_custom`, `is_private`, `sale_item_type` and `sale_item_id`, plus per page `redownload_urls` keyed by `sale_item_type + sale_item_id` (`p409037027`) and full album `tracklists` keyed by `a<id>`.
- **Saving a note:** `POST /api/collectionowner/1/edit_collection_item`, JSON `{fan_id, item_id, item_type: "a"|"t", why, favtrack_item_id?, crumb}`, the crumb from `data-crumbs` under that path. `ok: true` on success; an expired crumb is retried twice like the hide (§33). Notes over 500 characters are refused (`MAX_WHY_LENGTH`).
- **Who else has it:** `tralbumcollectors/2/reviews` and `/thumbs` (§1), first page.

## What we do

- **The card's parts are stored with the collection order** (`CollectionOrderEntry.card`), not on `items`: they're yours alone. A stored order without cards forces one full collection read so existing users get them.
- **Under the title:** "track" on a track (shown on hover, like Bandcamp's), or "featured track / favorite track: …" on an album with more than one track; your note with "edit", or the "Why do you love this …?" link; "appears in N other collections", which opens up to 3 reviewers with their notes and up to 20 avatars, leaving you out.
- **The editor:** the favourite-track picker (albums with more than one track, not private; a blank choice keeps Bandcamp's), a 500-character counter, Save (only once something changed) and Cancel. On `ok` the stored card is updated, so a reload shows the note.
- **Actions:** "download" (a link, new tab) when Bandcamp gave a download URL, and "hide album/track" (§33).
- **Session Origin rule** (§28): its `regexFilter` names the owner endpoints by one pattern, `api/collectionowner/1/[a-z_]+`. Naming hide and edit separately overflowed Chrome's 2KB compiled-regex limit; Chrome then drops the whole rule, and every signed-in post (wishlist, cart, reorder, hide) failed with "Rule with id 1 was skipped". Check `chrome.declarativeNetRequest.isRegexSupported` before widening it.
- **Grid and hover** match Bandcamp's collection: 230 px cards, five to a row on its 1234 px grid, and a dotted frame on hover or focus.
