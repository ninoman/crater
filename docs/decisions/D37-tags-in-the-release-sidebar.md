# D37. Tags in the release sidebar


Decided and built 2026-11-30. Code: `content/release/ReleasePageTags.tsx`, `PageAction.press` in `bandcamp/pageActions.ts`. Tested on the `page-actions.html` fixture (jsdom); **not yet tried on a live page**, so whether Bandcamp's handlers answer a scripted click is unconfirmed.

- **Two rows, each named for what it tags:** "Track" or "Album" (from the item key), then "Artist" for the selling account. They replace "You follow …" and "In your wishlist", which looked alike stacked.
- **Only what can hold tags gets "+ tag"** (§14): a release you own or wishlisted, an account you follow. Otherwise the row says "Wishlist or buy to tag" or "Follow to tag". Tags on anything else would be pruned by the next sync and shown nowhere.
- **`getItemTags` answers `{ source, tagIds }`** for owned items too, so the row knows to show *Owned* instead of the heart and cart.
- **Heart and Follow press Bandcamp's own buttons** (`#wishlist-msg` / `#wishlisted-msg .action`, the follow button). Its handlers send the request, and §21's watchers save it and open the picker by Bandcamp's heart. No new requests, and the page's controls and ours can't disagree. Following shows only a *Following* badge: no unfollow from the sidebar.
- **Cart** reuses §28's `setInCart`, starting from the page's own `data-cart`, so a release already in it shows filled.
