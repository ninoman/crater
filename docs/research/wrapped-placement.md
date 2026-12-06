# Crater Wrapped: placement, promotion and flow

Research, 2026-12-06, reviewed the same day. **Decided since in [D44](../decisions/D44-crater-wrapped.md):** Play opens Crater's own extension page, not an overlay, and cover art comes through an optional `f4.bcbits.com` permission. The text below is updated to match. Unlock timing, visuals and slides are still open. What the slides say and how they look are covered by the sibling notes (`wrapped-*.md`).

## Recommendation

1. **Primary entry: a `wrapped` tab on your own profile**, next to *Crate mates* and *For you*, shown only in season, with its own **glossy, Wrapped-branded look** that it keeps for the whole season (D44). **Play** opens Crater's own full-screen extension page in a new tab, where the story plays (D44). Nothing about Wrapped shows outside the season.
2. **Secondary: the toolbar badge plus a popup card**, and **a one-line callout in the release sidebar** (the D30 callout, open or collapsed). All three stop for good once the story is opened, and the callout shows at most 3 times. No new page banner and no browser notification. **After that, the way back is quiet:** the glossy profile tab and a plain *Wrapped* row in the popup, both until 31 January only (D44: "it shouldnt stay all year").
3. **Timing (D44):** it unlocks **when the full version ships** (the research had recommended 8 December, after December's Bandcamp Friday). The story counts purchases live through 31 December, then freezes as that year's final version, and **everything, past years included, is gone after 31 January.** Until it's complete, it ships in steps behind a query-param flag.
4. **Too little data:** below ~10 dated purchases in the year, or before the first collection sync (D39), the tab shows an empty state with the reason. Never a thin story.
5. **Flow:** auto-advance with pause (off under reduced motion), tap, arrow keys or swipe, 6–8 slides. **Every slide** has a share button (it pauses auto-advance) with **Save image**, **Copy image** and a feature-detected **Share…**, exported at 1080×1920. The end card adds **Replay** and *share all*. There's no direct desktop-to-Instagram share. Covers come through an optional `f4.bcbits.com` permission, asked the first time Wrapped is opened (D44). If it's declined, the saved image is a plain card.

## What changed in review

- **Unlock moved from 1 Dec to 8 Dec, and the story stays live through December.** Our data is purchases, not plays, and December's Bandcamp Friday (4 Dec 2026) is one of the biggest buying days of the year. A story frozen on 1 Dec would miss it.
- **The page banner was replaced by the release-sidebar callout.** It's an existing surface with an existing rule (D30), it doesn't add a new element on Bandcamp's own layout, and release pages are where people actually spend time.
- **Fixed a contradiction:** the tab can't be both "hidden outside the season" and "the home for past years". It's now shown in season only, and the popup links to `#wrapped` for past years.
- **Save image without cover art** was recommended for v1, after a live check (see *Export*). The maintainer chose to ask for the permission instead (D44).
- **Auto-advance is now on by default** (with pause). Off by default loses the Stories feel, and a pause control is enough for WCAG 2.2.2.

## Findings

### What Crater already has

- The content script runs on `bandcamp.com` and `*.bandcamp.com`, and `detectPageKind` returns `own-fan` on your profile. Profile tabs are plain `<li>`s in Bandcamp's tab bar with a shadow-root slot (`profileTabs.ts`). A new tab is one entry in `PROFILE_TABS` (`ProfileApp.tsx`). Hash routes make it deep-linkable; `openFollowsTab` in `background/follows/notify.ts` already opens `<profile>#follows` from the worker.
- The popup covers progress, settings, backup and export. The **toolbar badge is unused** (no `setBadgeText` in `src`).
- **Notifications** are an optional permission, requested only when someone turns on follow notifications (D23).
- **D30** is the house pattern for a nudge: shown only when it's useful, a fixed gap after **Not now**, no auto-open, and times kept in `chrome.storage.local`. `ComebackNudge.tsx` is the callout component.
- **Data:** ownership rows carry `addedAt`, so a year can be cut from purchase dates. Whether that's enough for good slides is the content session's question.
- **No key handlers** on `document` or `window` in `src/content`.
- **Hosts:** `host_permissions` = `bandcamp.com` and `*.bandcamp.com` (`shared/bandcampHosts.ts`). Cover art lives on `f4.bcbits.com`.

### Entry points compared

| Entry | Reach | Cost | Verdict |
|---|---|---|---|
| Profile tab `wrapped` | People on Bandcamp, on the page they already use to look at their own collection; D39 syncs on every visit, so the data is freshest there | One more `PROFILE_TABS` entry | **Primary.** It's the natural home, and **Play** opens the extension page from here. |
| Toolbar badge + popup card | Everyone with Crater, even off Bandcamp, but only if the icon is pinned (Chrome hides unpinned icons in the puzzle menu) | `chrome.action.setBadgeText`, one card | **Secondary.** Our only signal outside Bandcamp. The card links to the profile tab. |
| Release-sidebar callout | Active users, on the pages they visit most | Reuses the D30 callout and rule | **Secondary.** Adds no new element to Bandcamp's layout. |
| New page banner | Every Bandcamp page | A new injected element, styled to fit each page kind | Dropped. More intrusive than the callout, and it reaches the same people. |
| Browser notification | Only those who granted `notifications` for follows | No new permission for them | Skip. They opted in to news from their follows, not promotion. Revisit if reach turns out low. |
| Extension page (full tab) | Anyone, opened from any entry | A new build entry, leaves Bandcamp | **Where the story plays (D44).** It's our own page with no Bandcamp CSS, keys or player in the way, and it can ask for the art permission. |
| Popup as the player | Everyone | The popup is ~400 px wide and closes when you click away | No. It's a launcher, not a stage. |

**The tab's look (maintainer, 2026-12-06: "wrapped tab should have different look a bit glossy like in spotify and stay like that"):**

- **Unlike our other tabs,** which copy Bandcamp's look, the `wrapped` tab is meant to stand out. It's a glossy gradient label in the Wrapped palette, with a soft sheen.
- **It keeps that look all season,** not only while it's new, so there's no separate "new" dot.
- **The sheen runs once on hover,** not in an endless loop, and not at all under `prefers-reduced-motion`.
- **The palette and gradient come from the visuals research,** so the tab, the popup row and the story share one look.
- **How it's built:** the tab handle is a plain `<li>` in Bandcamp's markup, styled by the `crater-profile-tabs` style element that `profileTabs.ts` already injects. The gloss is a modifier class there, built from our tokens.

**Out of season** (maintainer: "it shouldnt stay all year"): the tab and the popup row both go away on 31 January.

### Timing

- **Every big recap is seasonal and launches in early December:** Spotify on 3 Dec 2025, Apple Replay on 2 Dec, SoundCloud around 3 Dec, and YouTube Music rolling out from about 24 Nov. They count listening up to roughly the end of November.
- **Purchases are lumpier than plays.** Bandcamp Friday 2026 fell on 4 Dec, the last of eight that year (Hypebot), plus the holiday buying. A December recap that ignores December undercounts the year for exactly the most active users.
- **Options:**
  - (a) **1 Dec, frozen.** Rides the Spotify wave but misses Bandcamp Friday.
  - (b) **8 Dec, live through 31 Dec, frozen on 1 Jan.** Recommended. Still inside the Wrapped season, and 8 Dec is always after the first Friday.
  - (c) **1 Jan, complete year.** Exact, but out of season and competing with nothing.
- Apple's model (Replay through the year, final in December) shows that a live, changing recap is accepted. Under (b), a card saved in mid-December says "so far".
- **Decided (D44):** "when full ships". It unlocks when the full version is installed, with no fixed date; until then it sits behind the query-param flag. The season ends on 31 January. Don't write "launch day" copy.
- **No server means no launch control.** The unlock is a date check in the worker, so everyone gets it the same day.

### Promotion without nagging

- **Three signals, each once:** the toolbar badge (`NEW`), the popup card, and the sidebar callout. Opening the story from any of them clears all three. **Not now** on the callout waits a fixed 3 days (D30), and the callout shows at most 3 times in the season. Dismissing the popup card is final.
- **No escalation:** no second round, and no "final cut" nudge in January. The tab quietly says "Final" from 1 January.
- **Getting back (maintainer, 2026-12-06: "we need to still have the way that users can review it").** After the first view nothing announces Wrapped again, but three quiet doors stay:
  - **Profile tab, in season:** the glossy `wrapped` tab, until 31 January. This is the main one.
  - **Popup, in season:** a plain row, *Wrapped 2026 · Replay*, at the bottom of the main view, styled like the other popup rows. No badge and no "new". It opens the extension page.
- **When the season ends (D44, "yes gone after jan 31"):**
  - On 1 February, the tab, the popup row and the page go away.
  - The stored summary is deleted too, past years included.
  - There's no year switcher, and nothing shows from February until the next Wrapped.
  - *Not taken:* keeping past years to compare (the research had recommended it).
- **Freeze:** at 1 Jan, store the computed summary (plain data from a pure function), not just a flag. Later re-syncs, D09's forgetting of unseen fans, or scorer changes must not rewrite a story someone already saved.

### Empty and error states

| State | The tab shows |
|---|---|
| No collection sync yet | "Crater is still reading your collection", with progress from the scan-progress hook |
| Fewer than ~10 dated purchases in the year | "Not enough in 2026 for a story yet", with the count |
| Parser broken or sync failed | The usual error state |
| Ready | Launcher card, **Play**, and past years |

If the data is too thin, don't show any signal at all: no badge or callout that leads to an empty state.

### Flow

- **Stage (D44):** Crater's own full-screen extension page, opened in a new tab by the worker (`chrome.tabs.create`) when you press **Play** at any entry. It's a new HTML entry in the build, like the popup. Bandcamp's CSS, key handlers and player bar can't reach it, so there's no shadow root or key-propagation work. **Esc** or closing the tab ends it.
- *Earlier recommendation, not taken:* an overlay in a shadow root on the Bandcamp page. It avoided a new page but had to fight Bandcamp's player bar and keys, and it couldn't ask for the art permission.
- **Navigation:** tap the left or right half, arrow keys, or swipe. Progress segments run along the top. Auto-advance is about 6 s per slide, with a visible pause button and hold-to-pause. It's off under `prefers-reduced-motion`.
- **Length:** 6–8 slides, about 45–60 s.
- **Audio (D44, maintainer: "each card should have some music playing in the background"):** each slide plays a track, chosen by the content work and played by the visual work. The story runs in its own tab, so it doesn't fight a Bandcamp tab directly, but it should pause on its own when the tab is hidden.
  - **Autoplay:** opening the tab gives it no user gesture, and browsers block sound without one. So the page opens on a **Start** screen. That one click also asks for the `f4.bcbits.com` permission (D44) and unlocks audio.
  - **With the controls:** the music pauses with the story and while the share sheet is open. There's a mute toggle next to pause.
- **End card:** one summary card with the same share button as every slide, plus **Replay** and **Share all slides** (see below). There is no "Post to Instagram" button, because nothing like that exists for desktop (see *Sharing to Instagram* below). Nothing leaves the browser unless you send it.
- **Data path:** the worker computes and stores the summary, and the extension page gets it over the typed message bus. The page only renders it.

### Saving and sharing each slide

Maintainer, 2026-12-06: "we need the way for the user for like save or ideally share each slide, not only the end summary."

- **Where:** one **Share** button at the bottom centre of every slide, the same place on each, as on Spotify's cards. It's outside the tap zones that move between slides. It's reachable by Tab, and **S** opens it.
- **What it opens:** a small sheet over the slide with **Save image**, **Copy image** and **Share…** (only where `navigator.canShare({files})` says yes), plus the one-line hint "For a Story, post it from your phone."
- **Auto-advance:** opening the sheet pauses the story, and closing it resumes from where it was. A long-press pause or keyboard focus on the button also holds the slide, so it never moves away under the cursor.
- **The exported image:**
  - **Size:** 1080×1920 PNG, a Story's frame.
  - **Rendering:** the slide is drawn again for export at that size, not screenshotted. Animations show their final frame, and the progress bar, buttons and cursor are left out.
  - **Safe areas:** keep the top and bottom ~250 px clear of key content, because Instagram's own header and reply bar cover them (a common rule of thumb, unconfirmed).
  - **Branding:** a small *Crater · Wrapped 2026* mark in the bottom safe area. No URL or handle; the maintainer may want one.
  - **File name:** `crater-wrapped-2026-03-<slide>.png`.
- **Covers:** they need the D44 `f4.bcbits.com` permission. Without it, a slide that leans on covers exports its plain fallback, and other slides are unchanged.
- **Share all slides** (end card): `navigator.share` takes several files at once, so where it's supported, all slides go to the phone in one share. There they make a carousel or a set of Stories. With **Save**, several downloads in a row trigger Chrome's "download multiple files" prompt, so *Save all* would need a zip (a library). Leave it out of v1 unless asked.
- **For the visual session:** per-slide export is cheap only if each slide can render at a fixed 1080×1920 into a canvas (or as SVG). Slides that rely on live CSS effects need a DOM-to-image step, which is slower and less exact. Design slides with export in mind.
- **Instagram tie-in:** the same three actions as the Instagram research below. **Share…** is the way to the phone, and the phone is where Stories are posted.

### Sharing to Instagram from desktop

Asked by the maintainer 2026-12-06: "how can we add an ability to share this to Instagram from desktop … I'm not sure that there is a way or not, but please check it."

**Short answer: there's no direct desktop-to-Instagram share.** The best we can do is make the hop to the phone, or to instagram.com, a single step.

**What exists:**

- **instagram.com on desktop** can make feed posts (since 2021, [TechCrunch](https://techcrunch.com/2021/06/24/instagram-post-from-desktop)). It can't post **Stories**, as far as the newest guides say ([Metricool, 2025](https://metricool.com/post-instagram-stories-computer/), [Sked](https://skedsocial.com/blog/create-instagram-stories-from-laptop)). A 9:16 Wrapped card is a Story image, so from desktop it can only go to the feed, cropped (feed takes up to 4:5; the exact crop is unconfirmed).
- **No share intent:** no URL opens instagram.com's composer with an image prefilled (nothing like Twitter's `intent/tweet`). None is documented and none was found.
- **Sharing to Stories** (`instagram-stories://share`, Android `ADD_TO_STORY`) is for **native mobile apps** only. The app puts the image on the system pasteboard and needs a Meta App ID ([Meta docs](https://developers.facebook.com/docs/instagram-platform/sharing-to-stories)). A web page or extension can't do this.
- **The Content Publishing API** is out:
  - it works for Business or Creator accounts only;
  - it needs app review for the publish permission;
  - the image must be at a **public URL** when it's published, which needs a server ([Meta docs](https://developers.facebook.com/docs/instagram-platform/content-publishing/)). That breaks "no backend, nothing leaves your browser".
- **Web Share with files** (`navigator.share({files})`) opens the system share sheet ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare)). Chrome supports it on Windows and ChromeOS since 89 and fully from 128, and Safari since 14. **Firefox doesn't share files.** Whether Instagram shows up as a desktop target, whether Chrome's macOS sheet offers AirDrop, and whether it works from a `chrome-extension://` page are all unconfirmed. They need a live check.
- **Copy image:** `navigator.clipboard.write` with a PNG works in Chrome 76+, Safari 13.1+ and Firefox 127+, on a click ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/write)). Pasting into instagram.com's composer is unconfirmed (likely not). It's useful for pasting into Messages or DMs. On a Mac it reaches an iPhone through Universal Clipboard, Apple's own feature, untested here.
- **A QR code can't carry the image:** the largest QR code holds about 3 KB, and a 1080×1920 PNG is hundreds of KB.

**Flows, ranked by effort and how smooth they feel:**

| # | Flow | Effort | Feel | Verdict |
|---|---|---|---|---|
| 1 | **Save image** (1080×1920 PNG) and a hint: "Post it as a Story from your phone, or as a post on instagram.com" | Tiny (already planned) | OK; the user moves the file | **Do it.** It's the baseline and works everywhere. |
| 2 | **Share…** with `navigator.share({files})`, shown only when `canShare` says yes | Small: one button, feature-detected | Good on a Mac (AirDrop or Messages to the iPhone, then Instagram → Story) and fine on Windows (Phone Link or Nearby Share) | **Do it, after a live check** that it works from the extension page. Hidden in Firefox. |
| 3 | **Copy image** | Small | Good for Messages, DMs or Universal Clipboard; no help with instagram.com | **Do it.** It's cheap. |
| 4 | ~~"Open on your phone" QR code~~ | Medium-high | Worse than 2 | **Dropped**, see below. |
| 5 | Content Publishing API | High, plus a server | n/a | **No.** It needs a server and a professional account. |
| 6 | Feed-ratio variant (1080×1350, 4:5) for instagram.com feed posts | Small | Avoids a bad crop | **Ask the visual session.** It's a second layout. |

**Why the QR route is dropped** (maintainer, 2026-12-06: "how will this work? the QR will open a mobile browser, but can they share image/video from it into instagram story?"):

- **Where the image would live:** nowhere. There's no backend, so the QR could only carry the summary (a few KB at most) in a link to a static page on our site. The phone's browser would draw the card again from that data, in memory.
- **No covers on the phone:** `f4.bcbits.com` sends no CORS header, and a web page can't ask for the extension's permission. So the phone's card would be a plain one, worse than the desktop image.
- **No reliable route into Stories from a mobile web page:**
  - `navigator.share({files})` opens the iOS or Android share sheet, and the OS, not the page, decides the targets ([W3C](https://www.w3.org/TR/web-share/)).
  - Whether Instagram offers **Stories** there for a web-shared image is unconfirmed on both iOS and Android.
  - Instagram's documented Stories route is for native apps only (`instagram-stories://`, `ADD_TO_STORY`, with a Meta App ID; [Meta docs](https://developers.facebook.com/docs/instagram-platform/sharing-to-stories)).
  - An open WebKit bug has apps missing from the iOS share sheet for web-shared files ([WebKit 261498](https://bugs.webkit.org/show_bug.cgi?id=261498)).
  - Nothing confirms video (mp4) either.
- **A better path already exists:** **Share…** from desktop sends the real image, with covers, to the phone (AirDrop on a Mac, Phone Link on Windows, or Messages). There it's an ordinary photo, and the Instagram app's own Story camera roll picks it up. That route is native and dependable.

**Mobile:** there's no Crater on phones, and Bandcamp's app doesn't run extensions. Firefox for Android does run extensions, and our minimum version 142 covers Android (D26). But the manifest doesn't declare Android support (no `gecko_android`), so AMO likely doesn't offer Crater there. Making Crater installable on Firefox Android is its own task (data sync on mobile, UI on small screens). It isn't worth it for Wrapped alone. On mobile, the practical bridge is **Share…** from desktop (AirDrop or Messages), then the Instagram app.

**Recommended:** every slide's share sheet has **Save image**, **Copy image** and a feature-detected **Share…**, with one line of help: "For a Story, post it from your phone." The end card adds **Share all slides**.

### Export: cover art

`f4.bcbits.com` answers without any `Access-Control-Allow-Origin` header (live check with `curl`, 2026-12-06), and `*.bcbits.com` isn't in `host_permissions`. A canvas that draws a cover is tainted, so `toBlob` throws. The worker can't read the bytes either.

- (a) **Saved image without covers:** type, colour and numbers only. This was recommended for v1, and is now the fallback when the permission is declined.
- (b) **Add `*.bcbits.com` to the required host permissions.** On update, Chrome disables the extension until each user accepts the new warning. Avoid.
- (c) **Request `*.bcbits.com` as an optional permission** on the first **Save image**. A content script can't call `chrome.permissions.request`, so the request needs the popup or an extension page. **Chosen (D44):** `https://f4.bcbits.com/*`, asked on a click on the extension page the first time Wrapped is opened. When granted, covers go in the saved image and slides take their colours from the art.

This is shared with the visual session, which owns how the card looks.

### How others do it

| Product | Entry | Timing and data | What transfers |
|---|---|---|---|
| Spotify Wrapped | An in-app prompt and Home banner on first open after launch, then search and a web page | 3 Dec 2025; data stops "a few weeks before"; a "coming soon" post the day before | One hero entry where you already are (our profile tab) and one prompt (our badge or callout). |
| Apple Music Replay | Music app Home, a Replay web page, and a playlist that updates through the year | Launched 2 Dec 2025 with data to the end of November; the playlist updates into late December | A live recap is accepted. That supports staying live through December. |
| YouTube Music Recap | Profile picture → Your Recap, saved as a playlist | Staggered rollout from about 24 Nov 2025 | It sits under the profile, as ours sits on the profile. |
| SoundCloud Playback | A Home banner, search "Playback", playlists | 1 Jan–30 Nov data; needs enough listening | A minimum-data gate is normal. |
| Last.fm | A per-user yearly listening report page, always reachable | No launch moment | Always-on works with years of data, but gives no reason to open it now. |
| Bandcamp | `bandcamp.com/2025`, a platform year in review, not personal | December | Bandcamp has no personal recap, and that's Crater's gap to fill. Unofficial "Bandcamp Wrapped" tools exist (e.g. macwright's), but they need you to paste a purchases page; Crater already has the data. |

**What transfers to an extension on someone else's site:** we can't own a home screen, so the profile tab is our home banner, and the badge plus the callout are our push. We have no server, so there's no launch day, no email and no friend comparisons.

Sources: [Spotify newsroom 2025](https://newsroom.spotify.com/2025-12-03/wrapped-top-artists-songs-albums-podcasts-audiobooks/), [AOL on Wrapped dates and cut-off](https://www.aol.com/articles/does-spotify-wrapped-come-know-000416076.html), [TechRadar on Replay 2025](https://www.techradar.com/audio/apple-music/apple-music-replay-2025-is-live-ahead-of-spotify-wrapped-heres-how-to-get-your-recap), [BGR on Replay](https://www.bgr.com/2041453/apple-music-replay-2025-now-available-how-to-find), [TechRadar on YouTube Music Recap](https://www.techradar.com/audio/audio-streaming/the-youtube-music-recap-for-2025-is-rolling-out-now-with-new-ai-tricks-heres-how-to-get-it), [SoundCloud help on Playback](https://help.soundcloud.com/hc/en-us/articles/4411713923483-Your-Playback-playlists), [Last.fm listening report](https://last.fm/user/LAST.HQ/listening-report/year), [Bandcamp 2025](https://bandcamp.com/2025), [macwright: Bandcamp Wrapped](https://macwright.com/2024/12/06/bandcamp-wrapped), [Hypebot: 2026 Bandcamp Fridays](https://www.hypebot.com/here-are-your-bandcamp-friday-dates-for-all-of-2026/).

## Open questions for the maintainer

Unlock ("when full ships") and expiry ("gone after jan 31") are decided in D44.

1. Minimum data for a story: ~10 dated purchases in the year, or higher?
2. Sharing: Save, Copy and Share… on every slide (recommended); the QR handoff is dropped.

## Not verified

- Competitor details come from press coverage, not from using the products. Their past-year archives are unconfirmed except Last.fm's.
- The Bandcamp Friday dates come from Hypebot search results. That December's is always the first Friday is a pattern from 2025–2026, not a promise.
- Nothing was run in a browser. Still to check live: whether the optional `f4.bcbits.com` permission covers every art URL (other `fN` hosts?), and how the prompt reads in Chrome and Firefox.
- Whether `addedAt` is filled for old purchases is the content session's question.
