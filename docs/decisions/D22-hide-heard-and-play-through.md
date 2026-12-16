# D22. Hide, heard and play-through


Decided and built 2026-10-24. Roadmap: *Hide, heard and play-through*. Code: `scoring/exclusions.ts`, `db/repo/hidden.ts`, `heard.ts`, `sellers.ts`, `background/hideHeardHandlers.ts`, `background/recommend/hideScopes.ts`, `shared/heard.ts`, `shared/playQueue.ts`, `hooks/useListPlayer.ts`, `useBandcampPlays.ts`, `rowActions.ts`, `src/ui/Menu`, `HeardBadge`, `PlayQueueBar`, `popup/HiddenList.tsx`. Tested on synthetic data and the fixtures (jsdom); not yet tried live.

## Hide and heard stay apart

- **Hide is a verdict, heard a state.** A hide takes a release, an artist or a label out of every recommender for good, until unhidden in the popup. Heard only marks a release you've listened to: it stays in with a badge and a dimmed cover, unless that list's *Hide heard* is on.
- **Hide wins.** A hidden release never shows, heard or not. Unhiding leaves its heard mark as it was.
- **Both filter in the worker, before the list is cut to length**, so *Hide heard* still returns a full list. `exclusions(mine, hidden, { release, heard })` takes the heard set only when the request asks (`getForYou { mode, hideHeard }`, likewise `getAlsoBought`, `getCrateMatesLatest` and `getStackPicks`). Stack picks pushed to tabs keep heard releases in, so while a stack's *Hide heard* is on the tab asks again on each push, as Also bought does; the switch (`hideHeard.stacks`) is shared by all stacks.
- **Heard is not a scoring signal.** "Heard but never wishlisted" might be a soft negative later, only if the eval shows it helps.

## Storage (schema v14)

- **`hides: '[kind+key]'`** replaces `hidden`. Releases are keyed by matchKey, artists and labels by their band account id, with the name they had when hidden, for the Hidden list. Dexie can't change a primary key in place, so v14 copies `hidden` into `hides` and drops it, like the v13 rename (§20).
- **Older backups.** `TABLES_RENAMED` maps `hidden` to `hides` as of v14, and `replaceAll` reshapes those rows as it imports them (`upgradeHide`, the same function the Dexie upgrade uses). `migrateRows` runs after writing, which is too late: an old row has no `[kind+key]`, so it can't be written at all. Import accepts the changed primary key the file names. The v11 golden backup has a hidden release, so the golden tests cover both the upgrade and the import.
- **`heard: 'matchKey'`**: `{ matchKey, heardAt, source }`, source `preview`, `bandcamp` or `manual`. A track of an album marks the album, from its stored record or, for previews, from the page (`current.album_id`). Marking again keeps the first time and source. Added in v14 (`TABLES_ADDED`), so older backups restore without it.
- **`heardTracks: 'matchKey'`** (v24): `{ matchKey, trackKeys, trackCount }`, the tracks heard so far of a release not yet heard in full. Dropped once the release is heard, or when it's unmarked. Track keys are `t<id>`, or `#<index>` where the page names no id.
- Clear data and the full backup include both. Nothing is pruned: a hide or heard row is ~50 bytes.

## Artists and labels

- **The menu:** *This release*, *Everything by &lt;artist&gt;*, *Everything on &lt;label&gt;*, each only where the account is known (`hideScopes`, pure):
  - With a `labelId` the release is sold from the artist's own account (§1, §3.3), so `bandId` is the artist and `labelId` the label.
  - Without one, the seller is the artist's account unless its stored items name other artists (compilations aside). Then it's a label's own account: there's no artist option, since hiding "everything by" that account would hide the whole label, and the label option names its host (`hyperdub`), since its name isn't known.
  - That check reads at most 25 items per seller (`multiArtistSellers`). Reading whole catalogs took Also bought's re-score from 62 to 217 ms in `pnpm perf`; with the sample it's 67 ms.
- **The check is per item, not ids:** an artist or label hide must catch releases scanned after it, so `exclusions` returns `allows(item)` beside the ids. A hidden artist matches `bandId`; a hidden label matches `labelId` or `bandId`, since a label sells either way.
  - For you and Deep cuts check the record they already read per chunk. Crate mates' latest checks the shown records, and now reads more until its 50 rows are full.
  - Also bought's co-owned scoring reads no records, so it reads the chunk's (`getShownFields`) only when an artist or label is hidden (`checksSellers`). Its same-artist and same-label picks are filtered too.
- **Gap:** a label account whose first 25 stored items are one artist is offered as that artist. Hiding it hides the label's account.

## When a play counts as heard

- **Every track, 30 seconds each** (changed 2026-12-01: before, 30 s summed over any tracks marked the whole release, so one track of an EP or a compilation greyed it out). A track counts after 30 s of listening to it, or when it ends after at least half of it was heard, for short tracks. Seeks don't count: a step between time updates over 2 s, or after a pause or `seeking`, is skipped. A manual mark still marks the release at once.
- **Across listens:** heard tracks are kept (`heardTracks`), so tracks 1–2 today and 3–4 tomorrow add up, from either player. The count is the release's streamable tracks.
- **A track page of an album** lists only its own track, so it records the track but can't finish the album until a listen on the album itself gives the count (`trackCount: null`).
- Marks made before this change stay.
- **Why 30 s per track:** it's the threshold streaming services count a play at, long enough that a mis-click or a quick skim doesn't count, short enough that sampling a release does. A 10-second preview proves little either way, which is why heard is a state and not a verdict.
- **Our preview player** (`usePreviewPlayer`) sends `markTrackHeard` itself, so every preview counts, wishlist cards included; lists flag the row once the worker says the release is heard.
- **Bandcamp's player** on release pages: `useBandcampPlays` listens on `document` in the capture phase, since media events don't bubble. It tells tracks apart by the stream URL's path (its query is a token that changes), matched against the page's `data-tralbum`. A track it can't match isn't counted, rather than risk marking the release too soon. Our own preview's audio element isn't in the page and our shadow roots' events aren't composed, so only Bandcamp's player reaches it. Mounted with the tag prompts, which never collapse.
- **Gap, untested live:** if Bandcamp's player keeps its `<audio>` out of the document, no events reach us. Then we'd need a main-world script hooking `HTMLMediaElement.prototype.play`. Checked on an album page 2026-10-31: its `<audio>` elements are children of `body`, so this doesn't apply there. Fan and discover pages are unchecked.
- **One thing playing at a time (added 2026-10-31):** when a preview starts or resumes, `usePreviewPlayer` pauses every `<audio>` in the page (`bandcamp/pagePlayer.ts`). Bandcamp's play button follows the `pause` event, checked live, so its UI stays right. The other way round, a `play` event from the page pauses the preview, which stays open and resumes from its Play button.

## Play through a list

- **One player per list** (`useListPlayer`): the pure queue (`shared/playQueue.ts`) over the visible rows, and one `usePreviewPlayer` whose URL is the current row's. A cover starts the queue at that row; a release's last track ending moves on to the next row, and the last row stops it. *Play all* starts at the top.
- **The list changing under it** (a hide, a reload, *Hide heard*): the same release keeps playing if it's still there, else the next row that is. *Changed 2026-11-03:* a reload that leaves out the playing release (it was just marked heard and *Hide heard* is on, or it fell out of the re-score) keeps its row in place until something else plays (`withHeld`). Without this, the 30 s heard mark skipped every release mid-play. Only a hide that covers it moves on. *Extended 2026-12-16 (D65):* every release marked heard while on screen now stays until the list is reloaded, reopened or re-sorted.
- **Where the player shows (added 2026-11-04):** on profile tabs (Picks, Crate mates' latest, New from follows, like Crate mates and the collection) in one `NowPlaying` in a `Dock` at the bottom of the window, so it stays in reach down a long list and every profile tab plays in the same place. Only the release sidebar's narrow *Also bought* list opens it under the playing row. `NowPlaying` has one layout, always in a `Dock`.
- **Keys while playing:** K play / pause, N next, P previous, Esc stop, on `document`, left alone while typing or with a modifier held. Space stays Bandcamp's.
- **Autoplay:** moving on starts the next release without a click. Chrome allows it because the page has had a user gesture (the first play).
- Lists: For you (every mode), Also bought, Crate mates' latest and, since the merge, New from your follows (§23). The wishlist and collection grids don't mark heard releases (§24, "Heard on cards").

## UI

- **`Menu`** wraps Radix's dropdown and portals into the shadow root, like `Tooltip`. Arrow keys move, Enter picks, Escape closes and refocuses the trigger.
- *Hide heard* is a checkbox in each list's toolbar, kept per list in `chrome.storage.local` and shown in every state. An empty list with it on says so and offers *Show heard releases*.
- Rows: a heard button (`aria-pressed`) next to the hide menu, and `HeardBadge` under the meta lines.
- **Popup:** a *Hidden* tab lists every hide, newest first, release names looked up from `items`, with Unhide.
- **Also bought's pushed re-scores** keep heard releases in. With *Hide heard* on, the sidebar asks again instead of showing the push.
