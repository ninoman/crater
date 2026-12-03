# D08. Following tags (planned)


Planned 2026-10-20; data source verified the same day. Roadmap: *Following tags*.

You create your own tags and assign them to the fans, artists and labels you follow. Then you filter your followings by tag. **Tags apply only to followings** (and, since §14, to releases in your wishlist), not to crate mates, supporters or other fans you don't follow.

## Data source (verified 2026-10-20)

- §1 missed it: a fan page's `#pagedata` has `following_bands_data` and `following_fans_data` (`item_count`, `last_token`, `batch_size: 20`), with the first rows in `item_cache.following_bands` / `item_cache.following_fans`. `following_genres_data` exists too; genres are out of scope.
- **The rest pages like the collection:** `POST https://bandcamp.com/api/fancollection/1/following_bands` (or `following_fans`) with `{"fan_id", "older_than_token", "count"}`. The response is `{followeers: [...], more_available, last_token}` (Bandcamp's spelling). Fixtures: `following_bands-p1.json`, `-p2.json`, `following_fans.json`, `following_fans-unknown-fan.json`.
- **Works logged out**, newest follow first. `"9999999999:"` as the token starts from the top. `count: 500` returns 500 rows in one request, so a full list is `ceil(n / 500)` requests.
- **Two lists, two kinds.** Band rows: `band_id`, `name`, `url_hints.subdomain` / `custom_domain`, `image_id` (avatar), `art_id`, `location`, `date_followed`, `token`. Fan rows: `fan_id`, `name`, `trackpipe_url` (the profile URL; username is its path), `image_id`, `location`, `date_followed`, `token`.
- **Nothing marks a label.** Artists and labels are both band accounts, which is how Bandcamp's own sub-tab ("artists & labels") lists them. No `isLabel`.
- `is_following` is from the viewer's side (false logged out). Ignore it.
- An unknown `fan_id` gives `{followeers: [], more_available: false, last_token: null}`, not an error.

## Bandcamp's following tab (captured 2026-10-20)

Fixture: `me-following-tab.html`, the rendered `#following-grid` with artists & labels open after "view all".

- **Routes are paths, not hashes:** `/<username>/following/artists_and_labels` and `/<username>/following/fans`. Bandcamp switches them with `history.pushState`, which a content script can't hook, so we watch the DOM instead.
- **Active state:** `#following-grid` gets `active` when the following tab is open. In `ol#following-tabs`, the open sub-tab's `li[data-tab="following-bands" | "following-fans"]` has `active`, and so does its container (`#following-bands-container` / `#following-fans-container`, `class="grid active"`). A `MutationObserver` on those class attributes tells us which list to show.
- **What we hide:** in each container, `ol.followeer-grid` and `.expand-container` (the "view all N" button and spinner).
- **A card** is `li.followeer` with `.fan-image` (avatar link + `img`), `.fan-username` (link and name) and `.fan-location`, then `button.follow-unfollow` with `data-band-id` + `data-band-name` (bands) or `data-fan-id` + `data-view="following_fans"` (fans). Our cards copy this layout, so they look native.

## Follow and unfollow: Bandcamp's own handler

We never send follow or unfollow requests. Bandcamp's fan-page script (read 2026-10-20) binds one delegated handler, `$("#fan-container").on("click", ".followeer .follow-unfollow", …)`. It reads the button's data attributes and does the request, crumb and retry itself:

- **Bands:** `button#follow-unfollow-band_<band_id>[data-band-id][data-band-name]`. Its handler finds the button **by that id**, then toggles `following` on it.
- **Fans:** `button#follow-unfollow_<fan_id>[data-fan-id][data-view="following_fans"]`. Its handler toggles `following` on the clicked button.
- So any card in this markup, anywhere inside `#fan-container`, gets a working follow button. Clicks go through Bandcamp's code exactly as on its own cards, including the mailing-list prompt after a band follow.
- **Duplicate ids:** Bandcamp's hidden list may hold a button with the same id, and `$("#…")` returns the first in document order. So our list goes **before** Bandcamp's `ol.followeer-grid`.
- **Keeping the DB in step:** a `MutationObserver` on our buttons' `class` sees `following` come and go. An unfollow marks the row `unfollowed` (dimmed, tags kept) so a quick re-follow loses nothing. The next full sync deletes rows still unfollowed, with their tags. A follow clears the mark.
- For the record, the endpoints behind it: `POST /fan_follow_band_cb` (`fan_id`, `band_id`, `action`, `crumb`) and `POST /fan_follow_cb` (`fan_id`, `follow_id`, `action`, `crumb`). An expired crumb returns `{error: "invalid_crumb", crumb}` and the script retries.

## Sync

- Followings are part of your own sync (§4): paced and off the budget. Since 2026-10-23 they run between the wishlist and the collection, so the tab fills in within seconds of a first sync, and each page is saved as it arrives (`putFollowing`, which keeps tags). Only the final `replaceFollowing` deletes, so a list that fails part-way can add followings but never delete any.
- **Always full.** With 500-row batches, even 600 follows is two requests per list, so there's no incremental mode. A full sync is the only way to notice an unfollow made elsewhere, and it deletes those rows.

## Data

- **Kinds:** `'fan' | 'band'`.
- **Schema v5 (additive; `itemKey` and `matchKey` untouched; v4 went to `fans.lastSeenAt`, §9):**
  ```
  following: '[kind+id], kind, *tagIds'
  tags:      '++id, &nameKey'
  ```
  `nameKey` = the trimmed, lowercased name.
  - Tags are stored on the following row. A join table isn't needed, because only followings can be tagged.
  - A row unfollowed on the tab keeps its tags until the next full sync deletes it (see *Follow and unfollow*).
- **Sync must not wipe tags:** `putFollowing` merges by key and keeps the existing `tagIds`. This needs its own test.
- **Deleting a tag:** one transaction deletes the `tags` row and removes its id from every following row, found through the `tagIds` index.
- **Bulk assign:** one message takes many keys and a tag id, and adds or removes it in one transaction.

## Filter

- Default mode is `all` (AND); `any` (OR) is an option.
- OR uses `where('tagIds').anyOf(...)`. AND queries by the first tag, then filters in memory with a pure `matchesTags(assigned, selected, mode)`.
- Kind isn't a filter of ours: Bandcamp's own sub-tabs (artists & labels / fans) pick it.
- A name search sits next to the tag filter.
- Follow lists are small (hundreds of rows), so filtering in memory is fine.

## Planned layout

- `bandcamp/following.ts` (`parseFollowingPage` + zod schema + fixture tests), the pagedata part in the fan page parser, and a request builder in `bandcamp/requests.ts`
- `bandcamp/followCard.ts`: builds a card in Bandcamp's markup from a following row. Like `FAN_PAGE_DOM`, it's the one place that knows that HTML, tested against `me-following-tab.html`.
- `db/repo/tags.ts` and `db/repo/following.ts`
- messages, named like the rest of `shared/messages.ts`: `listTags`, `createTag`, `renameTag`, `deleteTag`, `assignTag` (many keys, add or remove), `listFollowing`, `getFollowTags { kind, id }`, `exportTags`, `importTags`, and `getCrateMateStandings { fanIds }`, a batched `getCrateMateStanding`, so a list of fans is one message
- hooks `useFollowing(tagIds, mode)`, `useTags()`, `useFollowTags(kind, id)`

## UI: Bandcamp's following tab, modified

We change Bandcamp's own **following** tab on your profile instead of adding a tab of ours, and reuse its cards.

- **Why not decorate only Bandcamp's loaded rows:** it renders them 20 at a time, behind "view all N" and scrolling. A tag filter over whatever happens to be loaded would be wrong, and making Bandcamp load all of it is slow and fragile.
- **So we render the whole list in Bandcamp's markup:** inside `#following-grid`, Bandcamp's sub-tab bar (artists & labels / fans / genres) stays. In the artists & labels and fans containers, we hide Bandcamp's `ol.followeer-grid` and `.expand-container` (so its paging never runs), and insert our own `ol.followeer-grid` before them. It holds every following row from the DB as a light-DOM `li.followeer` built by `followCard.ts`. Bandcamp's CSS styles the cards, and its handler runs their follow buttons. The genres sub-tab is untouched. Selectors live in `FAN_PAGE_DOM`.
- **Card details:** the avatar is `https://f4.bcbits.com/img/<image_id, 10 digits>_41.jpg` for fans and bands alike. The link is `trackpipe_url` for fans and the band's subdomain or custom domain for bands.
- **Our additions sit in shadow roots:** the filter bar sits above our list. Each card gets one small host element holding its checkbox, tag chips, "+ tag" and, on fan cards, crate mate rank ("#4 crate mate"). The card itself must stay light DOM, because events from inside a shadow root don't match Bandcamp's `.followeer .follow-unfollow` selector. That's the one exception to "all injected UI in a shadow root". One React root renders into every card's host through portals, not one root per card.
- **Filtering** ~~hides non-matching cards (`hidden`)~~ (changed 2026-10-23) builds cards for the first 120 rows passing the filter, with "Show more" below the list (in its own shadow root) for the next 120. 600 follows meant 1,200 shadow roots up front: 2.1 s → 0.4 s in jsdom. Cards that stay are reused, so focus and button state survive; a card the filter drops is removed and rebuilt from the DB later. The one loss: an unfollow click whose request is still running when you filter its card away isn't marked until the next sync.
- **During a sync** the list reloads when `followed` changes and says "Still syncing your follows" while the sync is on that step (as the wishlist, §14).
- **Bulk tagging:** each card has a checkbox. With any checked, a bar shows "N selected · Tag… · Clear".
- **Tag colours** come from a fixed set of design tokens (`--dh-tag-1` … `--dh-tag-8`), picked by tag id, so a rename keeps the colour. No colour picker.
- New `src/ui/` components: `Chip`, `Checkbox`, and `TagPicker` (a wrapped Radix Popover with a combobox, where Enter creates a tag). Its portal goes to the shadow-root container.
- States:
  - loading, including "syncing follows"
  - empty: you follow no one
  - empty: no tags yet
  - empty: the filter matches nothing, with "Clear filters"
  - error (reuse `parserError`)
  - results

## Following tab as built (roadmap step 10)

Code: `src/content/following/`, mounted by `mountProfile`. Built 2026-10-21 and tested on the fixtures (jsdom); not yet tried on the live page with Bandcamp's own JS.

- **Lazy takeover:** a sub-tab's list is taken over the first time it opens, then stays taken over and mounted, so filters and selection survive switching sub-tabs. A `MutationObserver` watches only `#following-grid` and the sub-tab `<li>`s, not the cards.
- **Bandcamp's list comes back** while ours can't stand in for it: the worker is unreachable, or our list is empty and the sync hasn't finished, has failed, or hasn't seen you log in. It's hidden by a class on the sub-tab container and one injected `<style>`, not inline styles.
- **Cards are reused** across refetches and only moved when the order changes, so focus inside a card and Bandcamp's button state survive a tag change. A row unfollowed since the last sync is built without `following` on its button, so it offers "Follow".
- **Unfollow tracking** compares each button's class before its first change in a mutation batch with its class now, so a burst of class edits reports once.
- **Filtering** is in memory over the whole list (`followingFilter.ts`), since `listFollowing` with no tags answers every row. **Bulk actions** act on the checked cards still shown; hidden ones stay checked. The bulk bar floats at the bottom of the window, so it's in reach on a long list.
- **The tag editor** (`TagEditor` and `followTagHandlers` in `src/content/shared/`, renamed from `FollowTagEditor` when §14 shared it) is presentational: callers pass your tags, the account's tag ids and `useTags()`'s mutations. Step 11 reuses it on fan, release and band pages.
- **Parser errors** show as the scanner notices (`NoticeStack`) above the open list. A failed sync shows its message in the empty state.
- DOM tests run under jsdom (`// @vitest-environment jsdom`), on the fan page with its following grid swapped for the rendered one (`tests/followingTabDom.ts`).

## Tags on the account's own page

- On a fan page you follow, next to the crate mate badge, and on an artist's or label's pages (release pages via the publisher's `band_id`, §3.3, and the band's home page), show your tags as chips with "+ tag".
- Shown only when you follow the account, since only followings can be tagged. Not following shows nothing.

## Backup

- **Tags are hand-made and a re-sync can't rebuild them**, so a JSON export/import of tags is part of the feature. The file holds tag names and `[kind, id]` assignments. Import merges by `nameKey` and skips assignments to accounts you no longer follow.
