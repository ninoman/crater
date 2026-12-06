# Crater Wrapped: visuals research

Research for the maintainer's request of 2026-12-06 ("quality of the visual experience similar to Spotify … we can do a bit lower as well"). Research only: nothing here is decided. Placement and content are covered by the sibling `wrapped-placement.md` and `wrapped-content.md`.

Prototype (look-and-feel sketch, placeholder data; the "Still" button shows each slide's export frame with its brand footer; "Sound off" turns on a generated loop per slide that crossfades and pauses with the story): [docs/research/wrapped-visuals-prototype.html](wrapped-visuals-prototype.html), also published as a private artifact: https://claude.ai/artifact/ASvGHLtuHhVgRw5S5NUhRo

## Recommendation

1. **Tier: "a bit lower", done well.** Story-style 9:16 slides with real motion, built from React + CSS keyframes + the Web Animations API. **No new animation dependency.** Add Motion's `animate()` mini build (~2.5 kB gzip) only if hand-written sequencing gets painful.
2. **Direction: "Crate dig"** (option A below). Sleeves drop into a crate, get flipped through and pulled out; stats sit on price stickers; ink, kraft and paper with Crater's teal. It is ours: it comes from record digging and from the user's own cover art, not from Spotify's look.
3. **Where:** a full-screen extension page (`wrapped.html`), not injected into Bandcamp. That avoids shadow-DOM and Bandcamp CSS limits and gives a clean origin for canvas work.
4. **Cover art is the colour.** Tint each slide from a colour picked from the cover. Every slide plays its own Bandcamp preview, crossfading between slides, through a small story-music hook built from the preview player's pieces.
5. **Sharing every slide** (maintainer, 2026-12-06): each slide has a defined *still* (its final frame, the same state reduced-motion shows) with a small Crater mark. One exporter renders any slide's still offscreen at 1080×1920 and rasterises it with modern-screenshot (~14 kB gzip), covers inlined as data URLs. No per-slide canvas drawing code. Covers and colour picking need the `https://f4.bcbits.com/*` image host, requested as an **optional** host permission when the user opens Wrapped (see "Cover-art CORS").
6. **Not now:** Rive/Lottie/WebGL, audio-reactive visuals and video export. That is the "Spotify-level" tier: it needs a motion designer and tooling more than code.

Effort, "a bit lower": about 2.5–3 weeks of a session's work for 6–8 slides, every slide exportable, music on every slide, and the permission flow, plus design iteration with the maintainer. Effort, "Spotify-level": several weeks more, plus a motion designer and a Rive (or After Effects + Lottie) pipeline; see "Tiers".

## 1. What makes the big recaps feel premium

**Spotify Wrapped.**
- *One strong idea a year, kept simple.* 2024 (tenth edition) turned up colour and animation, with "vibrant colour combinations, playful layouts and lively animations" ([Spotify Newsroom](https://newsroom.spotify.com/tag/rebecca-lim/), [It's Nice That](https://itsnicethat.com/features/spotify-wrapped-2024-graphic-design-041224)). One critic credits its success to keeping colour and type simple and combining only a few techniques, compared with the busy 2021 edition ([Alex Jimenez](https://alexjimenezdesign.substack.com/p/three-design-elements-that-made-spotify)).
- *Custom type with a wide range.* 2024 used Spotify Mix, a custom face that runs from ultra-bold to condensed and skinny ([Fast Company](https://www.fastcompany.com/91239913/spotify-wrapped-2024-music-evolution)). Huge numbers and words set tight, in one family, carry most slides.
- *Physical-media texture.* 2025 was a "visual mixtape": cut-outs, doodles and textures inspired by mixtapes, CDs and scrapbooks, on black and white, with colour kept for artist images and album covers ([Spotify Newsroom](https://newsroom.spotify.com/2025-wrapped-user-experience/), [Hypebeast](https://hypebeast.com/2025/12/spotify-wrapped-2025-marc-hazan-interview)). This is the closest precedent for our idea: let the user's cover art be the colour.
- *Motion as a designed layer.* Spotify built 2025's motion in Rive: prototyped with dummy data, then driven with real user data by engineering ([Rive blog](https://rive.app/blog/spotify-used-rive-for-spotify-wrapped-2025); vendor account). 2026 adds topographic graphics that react to the music for the first time ([designcompass](https://designcompass.org/2026/12/03/spotify-wrapped-audio-reactive-design/)), with interactive games and an "Audio Twin" ([Fast Company](https://fastcompany.com/91650768/spotify-wrapped-2026-inside-the-design), [Engadget](https://engadget.com/2333246/spotify-wrapped-2026-will-reveal-an-audio-twin-that-shares-your-musical-tastes)).
- *Pacing.* Stories format: segmented progress bar, auto-advance every few seconds, tap left or right, hold to pause. One fact per slide, a build-up (count-up or reveal) before the number, then the top-item reveal. Music plays behind: your own top songs.
- *Shareable cards* at the end: a 9:16 summary poster made for Instagram stories.

**Apple Music Replay.** Native in the Music app since iOS 26, with the web version kept. 2025 was a theming refresh, not a redesign ([MacRumors](https://www.macrumors.com/2025/12/02/apple-music-replay-2025-fully-available/), [TechCrunch](https://techcrunch.com/2025/12/02/apple-musics-replay-2025-is-here)). The look is Apple's usual: full-bleed album art, blurred ambient backgrounds tinted from the art, and calm type. Premium through restraint, not effects.

**SoundCloud Playback.** Content-led more than design-led: top tracks, artists and genres, a "Music Doppelgänger", and stats for artists ([SoundCloud](https://community.soundcloud.com/playbook-articles/2025-playback-the-year-you-shaped-the-sound), [RouteNote](https://routenote.com/blog/soundcloud-playback-2025/)). I found no design write-up. The Doppelgänger is the same idea as our crate mates.

**What we take from this:** one visual idea held through every slide; one type family used at extreme sizes; colour from the music's own art; a build-up before every number; music behind the slides; a share card as the finale. None of that needs Spotify's budget. What does need it is custom illustration and a motion layer designed in a dedicated tool.

## 2. What our stack can do

### Where it runs

| | Injected into Bandcamp (shadow DOM) | Extension page `chrome-extension://…/wrapped.html` |
|---|---|---|
| CSS isolation | Shadow root; Radix portals need the shadow container | None needed |
| Full-screen, own fonts | Fights Bandcamp's layout; `@font-face` in shadow DOM is unreliable (must be declared in the document) | Yes |
| Canvas export of covers | Page origin is bandcamp.com; `f4.bcbits.com` sends no CORS header, so canvases taint | Extension origin; works with a host permission (below) |
| Preview audio | Works | Works |
| Firefox | Same | Same (MV3 extension pages are supported) |

Recommend the extension page, opened from a Bandcamp banner or the popup (placement research decides the entry points). Tokens: reuse `src/ui/tokens.css` for spacing, radii and the teal accent, plus a small `wrapped` token set (ink, kraft, paper, sticker colours, display type scale) defined once.

### Animation options

| Option | Size (gzip) | Good for | Cost |
|---|---|---|---|
| CSS keyframes + transitions | 0 | Drops, flips, rises, marquee, stickers. All of the prototype | Sequencing via `animation-delay` and custom properties; restart by toggling a class |
| Web Animations API (`el.animate`) | 0 | Imperative sequences, count-ups, pause/resume (`getAnimations().forEach(a => a.pause())`) | A little more code than a library |
| Motion `animate()` mini / hybrid | ~2.3–2.6 kB / ~18 kB ([Motion docs](https://motion.dev/docs/react-reduce-bundle-size), [feature comparison](https://motion.dev/docs/feature-comparison)) | Springs, timelines, stagger, React `AnimatePresence` for slide exits | One dependency; full React API is bigger |
| GSAP | 28 kB core (3.15.1, measured) ([GSAP](https://gsap.com/blog/size/), [Motion comparison](https://motion.dev/docs/gsap-vs-motion)) | Complex timelines, SVG morphing | Larger, imperative, little gain for us |
| Lottie (lottie-web) | 76 kB full / 46 kB light (5.13.0, measured), plus 10–150 kB JSON per animation ([dev.to](https://dev.to/fazalshah/gsap-vs-lottie-choosing-the-right-animation-tool-3d03)); dotLottie player is ~523 kB with its WASM | Designer-made After Effects animations | Needs a motion designer and AE; data binding is awkward |
| Rive | `@rive-app/canvas` 2.57.1: 993 kB WASM + 160 kB JS; `canvas-lite` (no text engine): 376 kB + 129 kB (measured; [runtime sizes](https://rive.app/docs/runtimes/runtime-sizes.md)) | What Spotify used: designed state machines bound to data | Needs a Rive designer; WASM must be bundled (MV3 forbids remote code: use `@rive-app/canvas-single` or ship the `.wasm`) |
| Canvas 2D / WebGL (e.g. own shader, three.js) | 0 to ~150 kB | Generative backgrounds, audio-reactive shapes | Most code; GPU cost; audio-reactive needs CORS on the audio (below) |

Sizes marked *measured* are gzip -9 of the unpkg files, 2026-12-06. Motion's mini figure is the vendor's claim; its full `motion.js` bundle measured 70 kB, so import only `animate` and let tree-shaking work.

Performance: animate only `transform` and `opacity`, which run on the compositor; keep blur to one layer per slide (the prototype's ambient cover blur); cap the mosaic to ~100 covers. Honour `prefers-reduced-motion` (the prototype switches all animation off).

### Colours from cover art

Draw a small cover (e.g. `_3` or 100 px size) to an `OffscreenCanvas`, read pixels, quantise (median cut or a 4-bit-per-channel histogram), pick the most frequent colour with enough saturation, then fix contrast with our `src/ui/color.ts` (`contrast`, `mix`). That is ~40 lines of pure code in `scoring/`-style isolation, testable on fixture pixel arrays; no library needed (node-vibrant and fast-average-color exist but add nothing we can't write).

Reading pixels needs a CORS-clean image. `f4.bcbits.com` returns no `Access-Control-Allow-Origin` header (checked 2026-12-06 with `curl -I -H "Origin: …"`), so a canvas that draws it is tainted. From an extension page, `fetch()` bypasses CORS only for hosts in the extension's host permissions, and today we only have `bandcamp.com` and `*.bandcamp.com` (`src/shared/bandcampHosts.ts`). Options:

1. **`optional_host_permissions: ["https://f4.bcbits.com/*"]`, asked with `chrome.permissions.request` when the user opens Wrapped (recommended).** No install-time warning, no disable-on-update. Then `fetch` → `blob` → `createImageBitmap` → canvas, all clean. Supported in Chrome and Firefox MV3.
2. Add it to the required `host_permissions`. Chrome may disable the extension on update until the user accepts the new warning. Avoid.
3. No permission: use Bandcamp's own page-design colours for artists (`parsePageDesign` already parses them) and generative colours elsewhere. Works without asking, but the cover-derived look and the PNG export with covers both fall away.

Fallback when the user declines: show covers as `<img>` (display needs no CORS), tint slides from a per-slide default palette, and export a share card without covers (titles only).

### Music behind every slide

Requirement (maintainer, 2026-12-06, via the coordinator): "each card should have some music playing in the background." The content session picks the track for each slide; this covers playback.

**Reuse the preview player's pieces, not the hook as it is.** `usePreviewPlayer` owns one `Audio` element, marks tracks heard (`markTrackHeard`), pauses Bandcamp's page players and carries seek and track-skip state for its UI. The story needs two elements for crossfades, no heard marks (the content session can decide otherwise) and no seek UI. So: a small `useStoryMusic(tracks, slideIndex, paused, muted)` hook that reuses the `getPreview` message (stream-URL lookup in the service worker, as now), the `PreviewTrack` type and the start-offset logic, and drives two `Audio` elements, A and B. What to play (which element, fade targets, fallbacks) is a pure function of `(slide, track states, paused, muted)`, testable without audio.

**Autoplay.** Chrome and Firefox both block audible playback until the document has had a user gesture. After that, `play()` works on any media element in that document, including ones created later. Chrome's rule is sticky user activation per document ([Chrome autoplay policy](https://developer.chrome.com/blog/autoplay), [MDN autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)). So one "Play" click on the intro unlocks sound for the whole story, as long as the story stays on one extension page (no navigation between slides). To be safe in both browsers: resolve slide 1's stream URL while the intro shows, and call `play()` synchronously inside the click handler, before any `await`. If `play()` still rejects with `NotAllowedError`, the story runs silent and the sound button reads "Tap for sound". Not tested on an extension page yet: check both browsers in the build spike.

**Crossfades.** On slide change, fade the current element 1 → 0 over ~400 ms while the next fades 0 → 1 over ~600 ms, by ramping `audio.volume` on `requestAnimationFrame`. Not Web Audio: a `MediaElementSource` of a cross-origin stream without CORS headers outputs silence, and `t4.bcbits.com` sends none. When neighbouring slides use the same track, it keeps playing with no fade.

**Preloading.** When slide *n* starts, resolve slide *n+1*'s stream URL via `getPreview` and load it into the idle element (`preload="auto"`, `currentTime` at the start offset), so the crossfade starts at once. Only one slide ahead: stream URLs carry expiring tokens, and preloading the whole story would fetch ~10 previews the user may never hear. Going back a slide resolves again.

**Pause, mute and what drives them.** One `paused` state drives three things: auto-advance, CSS animations (`animation-play-state`) and music (fade out ~250 ms, then `pause()`; resume fades back in). `paused` turns on when the user holds or taps Pause, opens the save or share sheet, switches to the still preview, or hides the tab (`visibilitychange`). After a sheet closes, resume only if the story was playing before it opened. Mute is separate: music volume 0 while the story keeps advancing; it lasts the session and is remembered in `storage.local` as a convenience. Both are real buttons with `aria-pressed`, built from our `Button`.

**When a preview fails** (no streamable tracks, a `getPreview` error, a media `error`, or no `canplay` within ~3 s): keep the previous slide's track playing under the new slide rather than crossfading to silence. If there is none, the slide runs silent and the sound button shows a quiet "No preview" state. Audio never blocks or delays auto-advance, and a missing song never shows as an error panel; errors are logged once.

**Exports stay silent.** The PNG pipeline rasterises the still only; no audio is involved. Playback-only parts (equaliser, preview progress) are hidden in the still, and the mute and pause controls sit outside the slide element, so they never appear in an image. If video export ever comes (Spotify-level tier), keep Bandcamp previews out of it: putting their audio in a file users share is a rights question, not a technical one.

**Audio-reactive visuals** (Spotify 2026) would need an `AnalyserNode` on the stream, which hits the same CORS silence. Fake it with a gentle pulse on a fixed timer while music plays. Not worth more for v1.

**Cost:** ~2–3 days for the hook, crossfades, preloading, fallbacks and the pause wiring, plus tests for the pure play logic.

### Exporting every slide as an image

Requirement (maintainer, 2026-12-06, via the coordinator; flow and control recorded by the placement session in D44): users can save, and ideally share, **every** slide, not only a summary card. That changes the export design from "one hand-drawn card" to "any slide, one pipeline".

**The still.** Every slide type defines its final frame as a *still* state: what is on screen when all its entrance animations have finished. Count-ups show the final number; sleeves are at rest; stickers have landed; looping motion (crate flips, mosaic drift) stops at a fixed, good-looking offset; playback-only parts (equaliser, preview progress bar) are hidden. This is the same state `prefers-reduced-motion` must show anyway, so it costs one CSS class per slide (`.still`), not a second layout. Rule for slide authors: a slide isn't done until its still looks right.

**Branding on every still.** A small footer on each slide: Crater wordmark, "Wrapped 2026", and the user's Bandcamp handle if they opt in. It sits in a fixed safe area (bottom 6% of the frame, clear of Instagram's story UI) and is part of the shared `WrappedSlide` frame component, so slide types can't forget it. It shows on screen too, quietly, so the export looks like what the user saw.

**One exporter.** Render the chosen slide in still mode into an offscreen 1080×1920 container on the extension page, inline its cover images as data URLs (we already hold them as blobs after the `f4.bcbits.com` fetch), wait for `document.fonts.ready`, then rasterise:

- **modern-screenshot (recommended)**: ~14 kB gzip (4.7.0, measured from unpkg); a maintained fork of html-to-image that embeds web fonts. html-to-image itself is ~7 kB. Both clone the DOM into SVG `foreignObject`, so they share the CORS caveat: images must be same-origin or inlined first ([monday.com engineering](https://engineering.monday.com/?p=11028), [modern-screenshot issue](https://www.github.com/qq15725/modern-screenshot/issues/54)). Inlining solves that for us.
- **Own canvas renderer**: exact and dependency-free, and still the better choice for a single fixed card, but with every slide exportable it means writing each layout twice (DOM for screen, canvas for export), which drifts. About a day per slide type, so 6–8 days, against 1–2 days for the shared exporter.
- html2canvas: avoid; it trips MV3's CSP ([Chromium extensions group](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/IuqtCfZcuEk)) and its FAQ advises against extension use ([FAQ](https://html2canvas.hertzen.com/faq)).
- `chrome.tabs.captureVisibleTab`: not a fit; it needs `activeTab` from an action click or `<all_urls>`, and captures at screen size only.

Known fidelity risks of the DOM route, to check in a half-day spike before building slides: CSS `filter: blur()` (the ambient cover background) and container-query units inside `foreignObject`, and Firefox's `foreignObject` rendering. If blur fails, pre-blur the cover once into a small data-URL image and use that on screen and in the export alike. If the spike fails broadly, fall back to the canvas renderer for the worst slides only.

**Save and share.** Save: `canvas.toBlob` → our `saveFile` hook. Share: `navigator.share({ files })` where `navigator.canShare({ files })` is true (Chrome on Windows, ChromeOS and macOS; not Firefox desktop), otherwise "Copy image" via `navigator.clipboard.write` with a `ClipboardItem` PNG, otherwise Save only. Show only the controls that work on this browser. "Save all" saves the PNGs one by one, no zip library (or skip it; placement decides).

Without the cover permission, stills still export, with covers replaced by the slide's colour field and the release title (display needs no CORS; export does).

## 3. Visual directions

**A. Crate dig (recommended).** Warm, tactile, a bit cheeky. A wooden crate is the stage: sleeves drop in, get flipped forward one by one, the top find is pulled out. Stats are round price stickers slapped on at an angle. Palette: ink black, kraft cardboard, paper, Crater teal as the accent, sticker orange and yellow; all other colour comes from the covers. Type: one variable family with a width axis (prototype: Archivo, 62–125 wdth) set condensed and huge for numbers, wide for crate stamps. Motion: springy drops, slow flips, stickers that land with overshoot. Why it's ours: digging is what Crater is for, and the crate makes cover art the hero, which is Bandcamp's real visual asset. Risk: can tip into cute; keep the crate as the frame and the covers as the content.

**B. Liner notes.** Calm, editorial, premium by restraint. Each slide is laid out like the back of a sleeve: catalogue number, tracklist-style rows, credits, a single big cover, generous white. Black on off-white, one colour picked from the top cover per slide. Motion: type that slides in line by line, covers that fade up, nothing bouncy. Cheapest to build and ages well, but less of a "wow" and less shareable.

**C. Colour fields.** Bold, generative, the closest to Spotify. Every slide is a full-bleed field of colours extracted from the year's covers: blurred gradients that drift, a mosaic that reassembles into your top cover, big numbers on top. Looks great with good covers and is the most "Wrapped"-like, but it reads as Apple Replay / Spotify, depends most on the CORS permission, and costs more GPU (big blurs).

A takes B's typographic discipline (one family, few sizes) and C's best trick (tint from cover art, used once per slide), which is what the prototype does.

## 4. Tiers

| | "A bit lower" (recommended) | "Spotify-level" |
|---|---|---|
| Format | 6–8 story slides, 9:16, extension page | 10–15 slides with mini-games and interaction |
| Motion | CSS + WAAPI (optional Motion mini, ~2.5 kB) | Rive state machines (0.5–1.15 MB gzip) or Lottie, designed in a motion tool |
| Art | User's covers, crate/sticker shapes in CSS/SVG | Custom illustration, textures, cut-outs per slide |
| Colour | Picked from covers, contrast-checked | Same, plus generative backgrounds |
| Music | A Bandcamp preview behind every slide, crossfaded, preloaded one slide ahead | Same, plus audio-reactive visuals (needs CDN CORS, which we don't have) |
| Share | Every slide as a 1080×1920 PNG still with branding, one DOM exporter (modern-screenshot) | Same, plus short video clips per slide (MediaRecorder on canvas) |
| New deps | modern-screenshot (~14 kB); optionally Motion mini | Rive or lottie-web, maybe three.js |
| People | A session plus the maintainer's design feedback | Plus a motion designer / illustrator |
| Effort | ~2.5–3 weeks of work sessions (incl. per-slide export and per-slide music) | Several weeks more, mostly design |

The gap that matters is design time, not code: the prototype shows the cheaper tier already gets real motion, colour and music. Spend the saved effort on copy and on choosing the right facts for each slide.

## Open points for the maintainer

- Ask for the optional `f4.bcbits.com` permission when Wrapped opens (recommended), or ship without cover colours and covers in the PNG?
- Direction A (crate dig) as prototyped, or B / C?
- Display typeface: a free Google font bundled in the extension (Archivo in the prototype), or the Helvetica stack Bandcamp uses everywhere else?
