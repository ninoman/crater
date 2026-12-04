# D28. Wishlist and cart from recommendations


Decided and built 2026-11-11, with requests captured from a signed-in browser. Code: `bandcamp/wishlist.ts`, `bandcamp/cart.ts`, `background/sessionOrigin.ts`, `background/cartStore.ts`, `hooks/useWishlistHearts.ts`, `hooks/useCartLines.ts`, `content/shared/PlayerActions.tsx`.

Every recommendation row (Also bought, For you, Crate mates' latest, New from follows) has a heart and a cart button, and the player has them beside the track title. The row's *Open in a new tab* button is gone: the title links to the release.

## What Bandcamp needs

- **Wishlist:** `POST collect_item_cb` / `uncollect_item_cb`, form-encoded `fan_id`, `item_id`, `item_type` (`album` or `track`), `band_id`, `crumb`. The crumb is per endpoint and session, from the page's `data-crumbs`, and lasts about 30 minutes, so the worker fetches the release page signed in right before each change. A logged-out page has no crumbs: that's `signed-out`.
- **Cart:** `POST cart/cb` with `req=add` (`item_type` `a`/`t`, `item_id`, `unit_price` in the seller's currency, `quantity`, `band_id`, `cart_length`, `sync_num`, a random `local_id`) or `req=del` (`id` of the cart line). No crumb. A stale `sync_num` answers `resync: true` with the cart as it stands and changes nothing, so we retry once with that state, as Bandcamp's own cart script does. A successful add answers the line's `id`. The page's `data-cart` holds `sync_num` and the lines; a release page carries it, a fan page doesn't.
- **Three things a browser page gets for free**, found one failure at a time:
  1. `X-Requested-With: XMLHttpRequest`, or every one of these answers HTTP 400 "oops".
  2. **bandcamp.com, not the artist's subdomain.** From the extension, the subdomain answers "request must use the base domain".
  3. **Bandcamp's Origin.** Chrome stamps extension requests `Origin: chrome-extension://<id>`, which Bandcamp reads as an unknown custom domain. `fetch` can't set Origin, so a declarativeNetRequest session rule (`declarativeNetRequestWithHostAccess`, no new install warning) sets `Origin` and `Referer` to bandcamp.com. It matches only these endpoints (and, since §29, `collection_reorder_cb`), POSTs, and requests from no tab (the worker), so Bandcamp's own pages are untouched.

## Behaviour

- **Optimistic.** A click shows the change at once and puts it back on a refusal or failure; the tooltip says which. Clicks while saving are ignored.
- **Heart.** An add is recorded locally first (`markWishlisted`), so the tag picker opens at once with an item to tag (§21, behind the same `tagPrompt` setting). A failed add takes the record out again; any tags stay for a re-add (§14). A removal is recorded only once Bandcamp confirms it. A row's heart wishlists its matchKey, the album even when the row links to one of its tracks. The player's heart wishlists the playing track, or the release when it has one track.
- **Cart:** the digital release at `minimum_price`, the price for fixed-price releases and the floor of name-your-price ones. A release with no price (free, or name-your-price from 0) opens its page instead, since a free item can't go in the cart. Physical formats need a choice and shipping, so they stay on Bandcamp's page. A row linking to a track of the album wanted reads the album's page for its price. The player's cart, like its heart, takes the playing track, or the release when it has one track; given the album's URL, it reads the track's page from the album's `trackinfo` (`title_link`). A track Bandcamp sells only with its album should have no price, so its page opens (not yet checked on a live page).
- **What's in your cart is left out of every list**, like wishlisted releases (`exclusions`, `inCart`). A track in the cart keeps its album in. Our copy (`cartStore`, session storage) comes from three places: any release or band page you open (its `data-cart`), and our own adds and removals. A fan page has no `data-cart`, so something added on Bandcamp only drops out of the profile tabs after the next release or band page.
- **Hearts and cart buttons start off**, since lists leave out what's in your wishlist and cart. A row you just changed keeps its filled button until the list reloads, then drops out.

## Custom domains

Added 2026-11-25. **Not yet tried on a live account**: built from captured fixtures only. Code: `setWishlistedFromFanPage`, `setInCartFromApi`, `background/sellerOf.ts`.

A release on a custom domain has a page we can't fetch (§5), so neither button reads it. Both POSTs were already on bandcamp.com; only the page's data is replaced, with no new permissions:

- **Seller:** the stored item's `bandId`, or the album's, or that of the item at the row's URL (a track's seller sells its album). With none known, the heart answers `unavailable` ("Open the release on Bandcamp to wishlist it") and the cart button opens the page, as for a free release. Nothing is sent.
- **Heart:** the `collect_item_cb` / `uncollect_item_cb` crumbs from your own fan page, fetched signed in (it carries both, like §29's reorder crumb). Item id and type come from the item key, so no `tralbum_details` call.
- **Cart add:** price from `tralbum_details` for the wanted key: `price`, or no price (open the page) when `free_download` or not `is_purchasable`. `sync_num` and lines from our cart copy (`cartStore`); with none, the request goes out as an empty cart (`sync_num` 1) and Bandcamp's `resync` answer supplies the real one for the single retry. A failed `tralbum_details` read opens the page. **Removal** needs only the cart line from our copy, so sends nothing when we don't have one.
- **Open questions for a live account:** whether a fan page's crumb is accepted for another band's release; whether the add's `unit_price` needs the seller's currency to match `currency`.


Checked 2026-12-04 (live cart adds, ~85 logged-out pages across USD, GBP, EUR, AUD, NZD, SEK, CAD, MXN, pre-orders and discounts): `minimum_price_nonzero` equals the page's offer price whenever `minimum_price` > 0; `tralbum_details` `price` equals it too (including a discounted release), so custom domains need no change. Bandcamp accepts a below-minimum `unit_price` into the cart and flags `has_additional_contribution` with a negative total, so the flag also shows for underpaying. Not covered: JPY, name-your-price with a floor above 0, a custom domain on a live account.
