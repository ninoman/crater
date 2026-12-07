# D45. Sharing Crater Wrapped

Decided 2026-12-07 by the maintainer, relayed by the coordinator. Roadmap: *Crater Wrapped sharing*. Builds on D44 (*Saving every slide*, *Cover art in the share image*).

## What the maintainer said

2026-12-07: "after wrapper app code is done, merge it and start working on the sharing functionalities (basically the only way is to export slide to the image, so they can share it in IG) I dont know if its worth exporting to the video too, because we need to make sure animations are ok and the sound is baked"

Asked whether to build image, video or both, the same day: **image per slide only for now**; video gets a short research note (below) and is decided later.

## Image per slide

- **A save button on every slide,** in the story's tool row. It pauses the story and downloads a 1080×1920 PNG of that slide, named `crater-wrapped-<year>-<slide>.png`. Since D46 (2026-12-07) it is one Save button with an Image / Video menu, in the controls beside the frame.
- **The settled frame:** the image is the slide's final state (`.wr-still`: entrances done, count-ups at their end values), without the story chrome (progress bars, buttons, now playing). The brand mark every slide carries signs it.
- **Covers need the D44 permission.** The page reads `f4.bcbits.com` images with the optional permission, as `useCoverTint` already does, so the canvas isn't tainted. Start asks for it once (D44); the save button asks too if it was never answered. Declined, covers become the plain colour fields that Sleeve already shows when art fails, and pictures without a fallback are left out.
- **No new dependency:** the page's own stylesheets and the slide's markup go into an SVG `foreignObject`, which the browser draws onto a canvas.

## Settled

The maintainer, 2026-12-07, after the first version and the shorter loading (D44): "merge it to main". The image export above is settled as built.

## Video export (research; decided and built in D46)

What a shareable video (an Instagram story is up to 60 s, 1080×1920, H.264 with AAC) of a slide or the whole story would take:

- **Approach A, record the page:** `chrome.tabCapture` or `getDisplayMedia` on the Wrapped tab, with `MediaRecorder`. Animations and sound come for free, but it records the window at its own size (not 1080×1920 unless the frame is laid out that big), real time only, with any jank or a slow cover in the take. `MediaRecorder` gives WebM (VP9/Opus); Chrome 126+ can write MP4 (H.264/AAC) for some setups, otherwise Instagram needs a conversion. Needs the `tabCapture` permission (a new install-time warning) or a screen-share prompt.
- **Approach B, render frame by frame:** step every animation to time *t* (Web Animations API `currentTime`, the count-ups driven by the same clock), draw each frame through the same SVG→canvas path as the image export, encode with WebCodecs `VideoEncoder` (H.264), mix the slide's track excerpt with `OfflineAudioContext` (same start point and fades as `useWrappedAudio`) into `AudioEncoder` (AAC), and mux to MP4 (a small muxer library, about 30 KB, lazy-loaded with Wrapped). Exact and independent of the window, but each SVG→canvas frame costs tens of ms: 15 s at 30 fps is 450 frames, roughly 10–30 s of work per slide.
- **Sound:** the track must be fetched as bytes (Bandcamp's mp3 URLs, from the worker or with a permission for their CDN) to bake it in; today the page only streams it in an `<audio>` element. Posting someone's music to Instagram may also get the story muted or taken down by Instagram's rights checks.
- **Risks:** animations built for CSS (keyframes, `animation-delay`) must all be seekable, so every entrance and idle loop needs checking; fonts and covers must be loaded before frame 0; long encodes need progress and cancel; WebCodecs H.264 encoding isn't in every Chromium build and is missing in Firefox (D26).
- **Cost:** A is about a day for a rough WebM; B is several days, plus a dependency and a careful pass over all 15 slides' motion. Rough guess, not measured.
