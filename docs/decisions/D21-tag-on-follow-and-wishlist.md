# D21. Tag on follow and wishlist


Decided and built 2026-10-23. Roadmap: *Tag on follow and wishlist*. Code: `bandcamp/pageActions.ts` (+ `pageActionsDom.ts`), `hooks/useTagPrompt.ts`, `hooks/useRecordFollow.ts`, `content/shared/TagPrompt.tsx`, `content/release/ReleaseTagPrompts.tsx`. Tested on a fixture of the controls as Bandcamp's JS renders them (jsdom, logged out); not yet tried logged in on live pages.

Before this, tags on a new follow or heart only showed after the next sync (§8, §14), so the moment you'd most want to tag it passed.

## Which controls

- **The heart** on album and track pages: `li#collect-item`, server-rendered as `#collect-item-placeholder` and filled in by Bandcamp's JS. Its `collectItem` / `uncollectItem` swap `wishlist` ↔ `wishlisted` **before** the request, and swap back if it fails. A revert reads as an un-heart, which undoes our mark. Neither class (owned: `purchased`) means nothing.
- **Follow** on band, release and fan pages: `#following-actions button.follow-unfollow`. `following` is on while you follow. After a band follow, Bandcamp may re-render it as a "Subscribed!" button (mailing list, class `subscribed`, no id), which counts as following. The server-rendered placeholder has no id and is ignored, so Bandcamp's first render isn't read as a follow.
- On release pages, Follow is the selling account (`bandId`), the same account whose tags the sidebar shows.
- **We send no follow or wishlist requests here**, as in §8: Bandcamp's handler does. We watch class changes. The hearts on someone else's profile are the exception since 2026-12-25 (D69).

## Watching

- One `MutationObserver` per control on `document.body` (subtree, child list, `class` only). Neither element lives for the whole page (the heart appears after load, the follow button is re-rendered), so watching the element itself would miss changes.
- A change counts only between two known states. Unknown (not rendered, owned) keeps the last known state.

## Saving

- **Follow:** `markFollowed` adds the account with the details on the page (name, URL, location; no avatar) and no tags. A row we already have keeps what the sync wrote and its tags; only the unfollowed mark is cleared. **Unfollow** reuses `setUnfollowed`, so a quick re-follow keeps the tags, and the next full sync deletes the row (§8).
- **Heart:** `markWishlisted` writes your wishlist `ownership` row (dated now) and refreshes your match index. An item you own stays owned; one already wishlisted keeps its date. It answers false before Crater knows who you are, and then nothing opens. **Un-heart** deletes the wishlist row but keeps `itemTags`, so a quick re-add keeps the tags; the next full sync drops them (§14).
- The release itself is in `items` already: opening its page saved it (`releaseOpened`).
- After either, the page's hooks refetch, so the inline tag editor shows at once.

## The picker

- After a heart, the usual tag picker opens **next to Bandcamp's button**, titled "Tag <name>", with the input focused. Escape or a click outside closes it. An un-heart closes it.
- It's `AnchoredTagPicker`: the same combobox as "+ tag", anchored to the page's element through Radix's `virtualRef` and portalled into our shadow root.
- It opens only once your tags and the saved heart have loaded; until then, and on errors (logged), nothing shows. The inline editor carries the error and empty states.
- On release pages the prompts mount in a shadow root of their own, since the sidebar renders nothing inside while collapsed.
- **No picker on Follow** (changed 2026-10-23). After a band follow Bandcamp often opens its mailing-list dialog, which takes focus and closed our picker. Waiting until nothing covered the button didn't hold up live, so a follow is only saved: the page's own tag line ("You follow …" and "+ tag") shows at once, and you tag from there.
- **Setting:** *Ask for tags when you wishlist*, under *On Bandcamp pages*, on by default. Off, the heart is still saved; only the picker stays shut.

## Hearts on someone else's profile

Added 2026-10-31. Code: `bandcamp/fanItemCard.ts`, `hooks/useFanCardWishlistChange.ts`, `hooks/useFanCardTagPrompt.ts`, `background/releaseFromCard.ts`. Tested on the signed-in fixture `fan-page-in-common.html`; the class changes are read from Bandcamp's `Fanpage.collectItem` / `uncollectItem`. Changed 2026-12-25 by [D69](D69-player-on-other-fans-profiles.md): signed in, our worker saves these hearts instead of Bandcamp's handler, and we swap the card's classes as it did. The watching below is unchanged and tried live.

- **The control:** each item card in a fan's collection and wishlist grids has its own `.collection-item-actions`, and Bandcamp swaps `wishlist` ↔ `wishlisted` on it, as on the release page's heart. Your own profile has neither class and is never watched.
- **Watching differs from the release page:** there are many cards and they arrive as you page, so reading one element's state doesn't work. One observer reads the old class of each changed card (`attributeOldValue`), so a newly rendered card is never a change. Bandcamp's add and remove are two class writes; only a card's first old value in a batch counts.
- **Saving differs too:** the release may not be in `items`, because no page of it was opened. `markCardWishlisted` adds a row from the card. A card doesn't carry the album of a track, and links to the album, so an unknown release gets its `albumKey` and URL from `tralbum_details`. If that fails, the heart is saved as a standalone release and the next sync corrects it.
- **The picker anchors to the card**, not the control, which Bandcamp may hide when the pointer leaves the card; or to the player's heart when that was clicked (D69). One picker is open at a time; a heart on another card replaces it.
