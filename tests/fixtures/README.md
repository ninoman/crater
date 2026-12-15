# Bandcamp fixtures

Captured logged out with curl on 2026-10-19 (Phase 0). Every parser in `src/bandcamp/` gets a test against these files. Re-capture them when Bandcamp changes something, and diff before you update tests.

| File | Request | Used by |
| --- | --- | --- |
| `album-page.html` | `GET https://floatingpoints.bandcamp.com/album/promises` | `parseReleasePage`: `data-tralbum` (with `release_date`, decisions §61), `#pagedata`, `#collectors-data` (first 80 thumbs and 6 reviews), ld+json, tags |
| `track-page.html` | `GET https://floatingpoints.bandcamp.com/track/movement-1` | `parseReleasePage` for tracks: `album_url`, `current.album_id`, track-only supporters |
| `tralbumcollectors-thumbs-p2.json` | `POST https://bandcamp.com/api/tralbumcollectors/2/thumbs` with `{"tralbum_type":"a","tralbum_id":3149089081,"token":"<last thumb token>","count":100}` | `parseMoreSupporters` |
| `tralbumcollectors-reviews-p2.json` | `POST .../tralbumcollectors/2/reviews`, same body using the last review token | `parseMoreSupporters` (reviewers are supporters too) |
| `album-page-compilation.html` | `GET https://jazzmanalbums.bandcamp.com/album/follow-me-to-the-popcorn-the-untold-history-of-the-belgium-popcorn-scene`, logged out (2026-10-22). Artist "Various Artists", sold from Jazzman's account, every `trackinfo[].artist` set (24 artists) | `isCompilation` through `parseReleasePage` (decisions §17) |
| `album-page-small.html` | `GET https://doorsdarkmancollective.bandcamp.com/album/summers-fault` (3 supporters, `more_thumbs_available: false`) | small-release fallback path |
| `fan-page.html` | `GET https://bandcamp.com/jiggypol` (10 items, so `small_collection` is true) | `parseFanPage` |
| `fan-page-medium.html` | `GET https://bandcamp.com/icantthinkofaname` (122 items, 9 wishlisted) | `parseFanPage` with pagination tokens |
| `collection_items-p1.json` / `-p2.json` | `POST https://bandcamp.com/api/fancollection/1/collection_items` with `{"fan_id":1138719,"older_than_token":"<token>","count":40}` | `parseCollectionPage`, token round trip |
| `wishlist_items.json` | `POST .../fancollection/1/wishlist_items` with `{"fan_id":1138719,"older_than_token":"<now>::a::","count":40}` | `parseCollectionPage` (wishlist) |
| `wishlist_items-hidden.json` | wishlist_items for a fan whose wishlist is hidden (`fan_id` 11705655) | hidden wishlist gives `{"error":true}` |
| `collection_items-subscription.json` | collection_items for `fan_id` 3837945 (2026-10-28), trimmed to two albums and a label subscription (`item_type: "subscription"`, `tralbum_type: "s"`) | subscriptions are skipped, not a parser error |
| `collection_items-unknown-fan.json` | collection_items with `fan_id: 1` | empty result: `items: []`, `last_token: null` |
| `collection_items-bad-token.json` | collection_items with `older_than_token: "garbage"` | error shape: HTTP 200 with `{"error":true}` |
| `following_bands-p1.json` / `-p2.json` | `POST https://bandcamp.com/api/fancollection/1/following_bands` with `{"fan_id":7027105,"older_than_token":"9999999999:","count":5}`, then the `last_token` (2026-10-20) | following parser: band rows, token round trip (decisions §8) |
| `following_fans.json` | `POST .../fancollection/1/following_fans`, same fan, `count: 20` (all 7, `more_available: false`) | following parser: fan rows, last page |
| `following_fans-unknown-fan.json` | following_fans with `fan_id: 1` | empty result: `followeers: []`, `last_token: null` |
| `me-following-tab.html` | `#following-grid` outerHTML from `https://bandcamp.com/randoom_taker/following/artists_and_labels`, logged in, after "view all" (2026-10-20, 232 cards). No crumbs or personal data in it | following tab selectors: active sub-tab, card markup, `button.follow-unfollow` data attributes |
| `me-fan-page.html` | `GET https://bandcamp.com/randoom_taker` in a logged-in browser (2026-10-20). Scrubbed: email, re-download `sig`/`payment_id` and CSRF crumbs are placeholders | `parseViewer` on a logged-in page: `identities.fan` is `{id, username, name, photo, private, url, verified}`; also `is_own_page`, `hidden_data` |
| `fan-page-in-common.html` | `GET https://bandcamp.com/otfx` in a signed-in browser (2026-10-21), a supporter of one of the viewer's releases. Scrubbed: the viewer's email is `fan@example.com`, their username, name, ids and band are placeholders (`viewer`, `1000001`…), crumbs are `CRUMB`, `ip_country_code` is `XX` | `parseFanProfile`: the header's `ol.info-items` → `li.genre-wrapper` reads "Electronic, 8 items in common" (signed in only); `fan_data.location` / `fav_genre`, `collection_data.item_count` (decisions §12) |
| `fan-in-common-lines.json` | The header's `li.genre-wrapper` text from five signed-in fan profiles, in each of Bandcamp's six languages (en, de, es, fr, pt, ja; 2026-12-04): counts 9, 1 and 2, and a bare genre twice. Only the genre line, no names or locations. Genres stay English; the separator is `,` except Japanese `、`; counts are plain digits | `parseFanProfile` in every language (decisions §12) |
| `purchase-confirmation.html` | The page checkout lands on, `GET https://bandcamp.com/download?cart_id=<id>&sig=<sig>&from=checkout`, logged in (2026-10-20, one track). Scrubbed: email is `fan@example.com`, every `sig`, crumb and `payment_id` is a placeholder | `isPurchaseConfirmationUrl` (the URL shape; `from` is gone from the address bar after load). `#pagedata` also has `download_items` with `cart_id`, `tralbum_id`, `item_type` |
| `band-page.html` | `GET https://floatingpoints.bandcamp.com/music`, logged out (2026-10-20). `/` 303s to the latest album, so `/music` is the band's home page. `data-tralbum` there holds only a url (no item), `data-band` has `id` and `name`, and the name sits in `#band-name-location` | `parseBandId`, `hasTralbumItem`, `detectPageKind` |
| `band_details.json` | `POST https://bandcamp.com/api/mobile/24/band_details` with `{"band_id":2009518365}` (Floating Points), logged out (2026-10-24). 28 releases with `release_date`, no URLs | `parseDiscography` (decisions §23), `parseReleaseDates` (decisions §61) |
| `band_details-label.json` | `band_details` with `{"band_id":3648395603}` (Peacefrog, a label): 127 releases, some sold from its artists' accounts (their `band_id`, `artist_name`) | `parseDiscography`: seller vs. followed account |
| `band_details-unknown.json` | `band_details` with `band_id: 99999999999` | error shape: HTTP 200 `{"error":true,"error_message":…}` |
| `tralbum_details.json` / `-track.json` | `POST .../api/mobile/24/tralbum_details` with `{"band_id","tralbum_type","tralbum_id"}`: the album *Mere Mortals*, and a Peacefrog single | `parseReleaseDetails`: `bandcamp_url`, `album_id`, `release_date` (unix s) |
| `tralbum_details-custom-domain.json` / `-custom-domain-track.json` | The same request for a release on a custom domain (2026-10-31): *Sidewinder EP* and its first track, on `craigieknowes.com`. `bandcamp_url` is the custom domain, not the subdomain | `parseApiRelease` (with `release_date`, decisions §61), `parseApiReleasePreview`, custom-domain jobs |
| `tralbum_details-custom-domain-track-album-only.json` | The same request for *Afterglow* on `craigieknowes.com` (2026-12-07), a track sold only with its album: `has_digital_download` and `is_purchasable` false, `price` null | `setInCartFromApi`: album-only tracks open their page (decisions §42) |
| `page-actions.html` | Bandcamp's heart (`li#collect-item`) and follow (`#following-actions`) controls, copied from the rendered DOM of `https://floatingpoints.bandcamp.com/album/promises` logged out (2026-10-23), plus the server-rendered placeholder, the "Subscribed!" variant from Bandcamp's `fan/band_follow` template and the fan page's button from `fan-page.html`. One `<section>` per case | `bandcamp/pageActions.ts`, `TagPrompt` (decisions §21) |
| `cart_cb-add.json` | `POST https://cosmosis.bandcamp.com/cart/cb` from a release page's "Add to cart", signed in (2026-11-11): `req=add`, `item_type=t`, `unit_price=1.49`, `sync_num`, `cart_length`, `fan_id`, form-encoded with `X-Requested-With`. Scrubbed: country is `XX` | `setInCart`: the new line's `id` and `sync_num` |
| `cart_cb-resync.json` | `POST https://bandcamp.com/cart/cb`, logged out, with a stale `sync_num` (2026-11-11) | `setInCart`: `resync: true` with `cart_data`, nothing added |
| `track-page-album-only.html` | `GET https://spacelab.bandcamp.com/track/dusk`, logged out with curl (2026-12-04), trimmed to the one `<script>` carrying `data-tralbum` and `data-cart`. A track sold only with its album: `current.minimum_price` 1.5, but `trackinfo[0].is_downloadable: false` and `download_pref` null | `setInCart`: album-only tracks open their album, no `cart/cb` (decisions §42); a track page's date is its album's (`current.release_date` null, decisions §61) |
| `track-page-purchased.html` | `GET https://turborecordings.bandcamp.com/track/exhilaration`, the `outerHTML` of a signed-in browser whose fan owns the track (2026-12-14), trimmed to the ld+json and the `data-tralbum` blob. Scrubbed: stream URLs' signatures are placeholders. `is_purchased: true` and `trackinfo[0].is_downloadable: 2`, a number, not `true` | `parseReleasePage` on a release you own |
| `collect_item_cb-base-domain.json` | `POST https://<artist>.bandcamp.com/collect_item_cb` from the service worker, signed in (2026-11-11). Scrubbed: `user` is `fan@example.com` | `setWishlisted`: HTTP 200 `{"error":true}`; why the wishlist POSTs go to bandcamp.com (decisions §6) |
| `orderhistory-get_items.json` | `POST https://bandcamp.com/api/orderhistory/1/get_items` from the worker, signed in (2026-12-06), six lines picked from the full history: a pre-order album, a track, a €0.50 name-your-price tip, a gift card, a gift, an old order with no `base_price`. Scrubbed: payer name, email, card, recipient, download links, `sig`, `cart_id` and `bandcamp_id` are placeholders | `parsePurchasesPage` (decisions §44) |
| `orderhistory-get_items-end.json` / `-invalid-crumb.json` | The same endpoint past the last line (`items: []`, `last_token: null`), and without a crumb (`{"error":"invalid_crumb","crumb":…}`, crumb replaced) | end of paging; the crumb handshake |


`fan-page.html`, `band-page.html`, `album-page.html` and `track-page.html` also test `findReleaseLinks` (page badges, decisions §15): the id-carrying cards, the skipped tracklist and links back to the page itself.

## Refreshing the public fixtures

```bash
npm run fixtures:refresh              # capture into tests/fixtures/.fresh/ (gitignored) and report
npm run fixtures:refresh -- --write   # also overwrite the saved fixtures
npm run fixtures:refresh -- album-page.html   # only some (p2 files need their first page listed too)
```

It re-fetches every logged-out fixture above (one request at a time, 1.5–3 s apart, using the builders in `src/bandcamp/requests.ts`), then for each one:

- runs the real parser on the fresh body and reports any `ParserError` / zod failure (`BROKEN`). The error-shape fixtures must still be rejected with `BandcampApiError`;
- compares structure with the saved fixture, not text: key paths and value types, for JSON bodies and for the `data-tralbum`, `#pagedata`, `#collectors-data` and ld+json blobs of HTML pages (`DRIFT` lists removed, added and retyped paths).

The exit code is 1 on `BROKEN` or `DRIFT`. Fresh data is a different sample, so a field that is sometimes `null` can show up as a harmless type change (`number -> null|number`); a removed or renamed path, or any `BROKEN`, is the real signal. Skipped, since they need a logged-in session: `me-fan-page.html`, `fan-page-in-common.html`, `me-following-tab.html`, the purchase page and the `orderhistory` files.
| `search-bands.json` | `POST https://bandcamp.com/api/bcsearch_public_api/1/autocomplete_elastic` with `{"search_text":"Neil Landstrumm","search_filter":"b","fan_id":null,"full_page":false}`, logged out (2026-12-15). Without `fan_id` and `full_page` Bandcamp answers `MissingParamError` | `parseBandSearch` (decisions §60) |
| `search-albums.json` | The same with `search_filter: "a"`, trimmed from 50 results to 13: one per selling account (12), plus a collaboration ("Neil Landstrumm & Brain Rays") | `parseAlbumSearch`: `band_name` is the artist line, `band_id` the seller |
| `music-page-label.html` | `GET https://peacefrog.bandcamp.com/music`, logged out (2026-12-15), trimmed to the `data-band` script tag and the music grid (4 of 16 cards, 11 of 89 `data-client-items`). `is_label` true; cards link relative for the label's own releases and absolute with `?label=…&tab=music` for roster accounts. An artist's own account leaves `artist` out of its own `data-client-items` (tested by removing it) | `parseMusicPage` (decisions §60) |
