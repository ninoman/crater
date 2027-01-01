# Chrome Web Store listing: compliance text

*Facts below were checked against `src/manifest.ts` and the code on 2026-10-24, the host permissions, permission justifications and data disclosures on 2027-01-02; the descriptions were refreshed on 2026-12-16. Re-check them if the manifest changes.*

## Single purpose

Crater helps you discover music on Bandcamp. It builds a local database of Bandcamp fans and their collections, and uses it to show who else bought a release, which fans share your taste, and what to buy next.

## Short description (manifest `description`)

Find your next record through what real Bandcamp fans bought. Picks, crate mates and your year, wrapped. Private and free.

The store shows it under the name; it comes from the manifest, so a change goes live with the next release.

## Detailed description

Settled 2026-12-16 with the visuals in [store/](store/README.md). Paste as is. The store shows plain text and doesn't render Markdown, hence the capitals and • bullets.

```text
Find your next favourite record through what real Bandcamp fans actually bought.

Crater reads the collections of people who bought the music you love and turns them into recommendations, right inside Bandcamp. No algorithm trained on streams, no sponsored picks: just purchases.

WHAT YOU GET

• Dig deeper on every release: a sidebar on album and track pages.
  – Also bought: what other buyers of this release own, ranked by how strongly they're connected, not just by popularity.
  – Artist and Label (new): the rest of the artist's and label's catalogue, ranked by what this release's buyers own, or newest first.
  – Stack: add a few releases you love and see what their buyers have in common.

• Crate mates: a tab on your profile ranks the fans whose collections overlap yours most, all time or lately. On other fans' pages you'll see where they rank ("your #4 crate mate · 37 in common").

• For you: picks your crate mates own and you don't (All time, Fresh or Deep cuts), a feed of what they just bought, and new releases from the artists and labels you follow.

• Listen as you dig: preview any pick, or press Play all and work through a whole list. One player follows you across your profile tabs, and anything you've heard gets a mark you can hide.

• Tags for follows and wishlist: tag artists, labels, fans and saved releases, then filter by tag. Tags show on each artist's and release's page too.

• Page badges (optional): see at a glance which releases you own, have wishlisted, or how many crate mates have.

• Crater Wrapped (December and January): your year on Bandcamp as a story you can save and share: your records, your sound, your deepest cut and what you put back into the music.

PRIVATE BY DESIGN

Everything stays in your browser. There's no account, no server, no analytics and no tracking. Crater only talks to Bandcamp, at a slow, polite pace, with a daily request limit.

YOU'RE IN CONTROL

Pause or resume scanning from the popup, tune the scanner, unhide anything you've hidden, export lists as CSV, back up or restore your database, and clear all data at any time.

HOW IT WORKS

Open Bandcamp while signed in. Crater syncs your collection, wishlist and follows, then gradually reads the public collections of fans who bought the same releases. Recommendations get better the more you browse.

Crater is an independent project and isn't affiliated with Bandcamp.
```

## Manifest permissions

| Permission | Used for | Justification (for the store form) |
| --- | --- | --- |
| `storage` | `chrome.storage.local` for settings, scanner pacing/back-off state, UI preferences and recent errors; `chrome.storage.session` for the list of release pages open in tabs and the user's Bandcamp cart as last seen | Stores the user's settings and the scanner's small working state on their device. The large database lives in IndexedDB, which needs no permission. |
| `declarativeNetRequestWithHostAccess` | One session rule from the service worker, on its own POSTs to `bandcamp.com/collect_item_cb`, `/uncollect_item_cb`, `/cart/cb`, `/collection_reorder_cb` and `/api/collectionowner/1/…` | When the user clicks the heart or cart button, drags their collection into a new order, hides or unhides a release or saves a note on it, the extension makes that change on their Bandcamp account. Bandcamp only accepts these from its own origin, and `fetch` can't set the Origin header, so the rule sets Origin and Referer to bandcamp.com. It applies only to requests the extension makes, never to pages the user browses, and uses only the Bandcamp host access the extension already has. |
| `unlimitedStorage` | IndexedDB, which holds the local database of fans and collections | Crater keeps a local database of scanned Bandcamp fans and collections that can grow past the browser's default per-site cap, which Chrome shrinks as the disk fills. The permission stops the browser cutting a scan off mid-write. Nothing leaves the device; the popup's *Free up space* forgets old scans on request. |
| `alarms` | `chrome.alarms` in the service worker | Wakes the service worker to continue the background scan queue at a polite pace (a service worker can't keep timers alive between wake-ups) and to run daily clean-up. |

Not requested: `tabs`, `cookies`, `activeTab`, `scripting`, `webRequest`, `history`, `downloads`, `identity`. `chrome.tabs.query` and `tabs.sendMessage` are used only on Bandcamp URLs, which the host permission already covers, so the `tabs` permission isn't needed. Cookies are never read; the browser attaches them to the worker's fetches to Bandcamp (`credentials: 'include'`).

## Host permissions

Declared as `https://bandcamp.com/*` and `https://*.bandcamp.com/*`. The same patterns are the content-script matches.

| Host | Justification |
| --- | --- |
| `https://bandcamp.com/*` | The service worker calls Bandcamp's collection, wishlist, follows, purchase history, supporters and search endpoints, reads the public release lists of the artists and labels the user follows (`/api/mobile/24/band_details` and `tralbum_details`), and loads fan pages. It also makes the changes the user asks for: wishlist, cart, collection order, hide/unhide and notes. Without this permission those cross-origin requests fail. It also lets the worker send the user's own Bandcamp session cookies, so their private wishlist and purchases can be synced. The content script runs here to show the profile tabs and fan-page rank. |
| `https://*.bandcamp.com/*` | Artists and labels host their release and catalogue pages on subdomains. The content script runs here to show the *Also bought* sidebar, and the worker fetches release and `/music` pages from these hosts to read tags, label, catalogue and supporter tokens, and signed in when the user changes their wishlist or cart. |

Optional, asked for at runtime and never needed for the rest of Crater:

| Host | Justification |
| --- | --- |
| `https://t4.bcbits.com/*` | Bandcamp's music server. When the user presses *BPM?* on the player, or turns on BPM detection for every track they play, the extension downloads two or three 15-second parts of the playing track and works out its BPM on the device. It is also used to put a track's music into a video the user exports from Crater Wrapped. Only Bandcamp's own preview streams are read, and no audio is kept or sent anywhere. |
| `https://f4.bcbits.com/*` | Bandcamp's image server. Lets the extension draw cover art into the images and videos the user exports from Crater Wrapped, and tint its slides with the covers' colours. Asked for when the user starts Wrapped. |

No other host is contacted by script. Without these two optional permissions, cover art and avatars from `f4.bcbits.com` are loaded by the page as ordinary images, and Crater's own player plays Bandcamp's streams (`t4.bcbits.com`, sometimes by way of `bandcamp.com`) as ordinary media, which needs no host permission. The permissions are only for reading those files' contents by script. Custom-domain Bandcamp sites are out of scope.

## Remote code

None. All code ships in the package.

## Data usage disclosures (for the Privacy tab)

Everything below is stored on the device only and never sent to us or anyone else. Chrome asks for it to be disclosed all the same ([User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), question 3).

| Category | Tick | What it covers |
| --- | --- | --- |
| Personally identifiable information | Yes | Bandcamp fan ids, usernames, display names and picture ids: the user's and other fans' |
| Financial and payment information | Yes | The user's Bandcamp purchase history with the amount paid, used for Wrapped. No card or bank details |
| Web history | Yes | Which Bandcamp releases the user opened or played. Bandcamp only |
| User activity | Yes | Heard tracks, and the wishlist and cart clicks made through Crater |
| Website content | Yes | Releases, collections, wishlist, notes, cover art ids and other Bandcamp page data |
| Location | No | Followed artists', labels' and fans' profile location is stored; the user's own location is not |
| Health information | No | |
| Authentication information | No | Cookies are never read or stored |
| Personal communications | No | |

Do not select *I do not collect any user data*. *Other user data* (announced for January 2027) is for data sent off the device, so it doesn't apply.

- **Certifications:** data is not sold; not used for anything unrelated to the single purpose; not used for creditworthiness or lending.
- **Privacy policy URL:** https://ninoman.github.io/crater/privacy.html, published from `site/privacy.html` by the [Pages workflow](../.github/workflows/pages.yml). Keep it in step with `docs/privacy.md`.
