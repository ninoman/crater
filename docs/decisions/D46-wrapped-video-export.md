# D46. Wrapped video export

Decided 2026-12-07. Roadmap: *Crater Wrapped: save a slide as a video*. Builds on [D44](D44-crater-wrapped.md) (the story, its music) and D45 (per-slide PNG export).

## The ask

The maintainer, 2026-12-07: "start the session about the recording as a video. Try to build that, making sure the audio is backed into it."

- **This reverses D45's "video decided later".** D45 held video back because "we need to make sure animations are ok and the sound is baked". Video is now built, with the slide's music baked into the file.
- **Target:** Instagram Stories and Reels, 1080×1920, 9:16.

## Approaches weighed

**(a) Real-time capture: DOM → canvas each frame → `canvas.captureStream()` + WebAudio → `MediaRecorder`.**
- No browser API draws live DOM to a canvas. The only route is the D45 one: serialise the slide into an SVG `foreignObject`, load it as an image, draw it. That takes tens of ms per frame for a slide full of covers, so at 30 fps in real time frames drop and motion stutters.
- Audio: a `<audio>` playing a no-CORS `bcbits.com` stream feeds silence into a `MediaElementSource`, so the bytes must be fetched anyway (see below).
- Chrome's `MediaRecorder` can write MP4 (H.264/AAC) in recent versions, WebM elsewhere. Variable frame timing and a recorder that keeps whatever frames arrive make A/V sync "roughly".
- Export takes exactly as long as the video and the tab must stay in front.

**(b) `chrome.tabCapture` (or an offscreen document consuming its stream).**
- Captures the real compositor output and the tab's audio: the smoothest motion and the least code.
- But it captures the window as it is. 1080×1920 needs a 9:16 popup window at the right zoom, the cursor and any resize show up, and the user must leave it alone for the whole run. A new `tabCapture` permission, real-time only, and Firefox (D26) has no `tabCapture`.
- Output is a `MediaRecorder` file again, so the same container and sync caveats as (a).

**(c) Frame-by-frame render + WebCodecs (`VideoEncoder` / `AudioEncoder`) + an MP4 muxer.** *Chosen.*
- **Time is virtual.** For frame *n* the slide is set to t = n / 30 s: CSS animations through `document.getAnimations()` → `currentTime`, and the JS count-ups (`wrapped/ui/motion.tsx`, today on `requestAnimationFrame` + `performance.now()`) through a slide clock the export drives. Then the D45 renderer draws that frame at 1080×1920 into a canvas, it becomes a `VideoFrame` with timestamp n / 30 s, and `VideoEncoder` encodes it. A slow frame makes the export slower, never the video choppier.
- **Audio is mixed offline.** The page fetches the slide's track, `decodeAudioData`, and an `OfflineAudioContext` renders the same excerpt the story plays: from about 38 % in (`excerptStart`), fade-in `FADE_MS`, fade-out over the last `END_FADE_MS`. The PCM goes to `AudioEncoder`. The fade timings become one pure function shared by playback and export, so the file sounds like the story.
- **Sync by construction:** video and audio share one timeline in samples and frame timestamps, so there's no drift to correct.
- **Container: MP4, H.264 High (`avc1.640028`, level 4.0 covers 1080×1920 at 30 fps) + AAC-LC (`mp4a.40.2`)**, what Instagram accepts best. The muxer is a new, small dependency (`mediabunny`, the successor of `mp4-muxer`), lazy-loaded with the export like D44's rule for the animation library, so the popup and content script never load it.
- **If the browser can't encode AAC** (`AudioEncoder.isConfigSupported` false: some Linux Chrome builds), the control says so and offers no video. No WebM fallback, since Instagram handles WebM poorly. Same for H.264 at that size.

**Why (c), in one paragraph:** it's the only approach whose output doesn't depend on the machine's speed or the user's window. Every frame is drawn at exactly 1080×1920 and 30 fps however long a frame takes, the music is mixed sample-accurately from the same timeline, so A/V sync can't drift, and it writes MP4 H.264+AAC, which Instagram takes without conversion. It reuses D45's `foreignObject` renderer instead of a second way to draw slides, needs no `tabCapture` permission or special window, runs with the tab in the background and stays portable to Firefox's WebCodecs. The costs are a lazy-loaded muxer, a virtual clock for the count-ups, and an export that may take longer than real time: acceptable for a 15 s file.

## Scope: one slide per file

- **The control exports the slide on screen as a 15 s video**, next to D45's image button. Using it pauses the story, like D45.
- **Why not the whole story:** 13 slides + collage + end card at 15 s is about 3 min 45 s, past Reels' 3-minute limit and cut into 60 s pieces by Stories. One slide is one Story, 15 s, the native length. It also keeps each export short (estimate below) and the file small.
- **The end card** uses its own ending: about 20 s with the 4 s fade (`FINAL_FADE_MS`), as in the story.

## Network and permissions

- **Covers:** as D44/D45, the page fetches `f4.bcbits.com` with the optional permission; declined, the frame falls back to D45's plain card.
- **Audio:** stream URLs are `https://t4.bcbits.com/stream/…` (signed, short-lived), which redirect to another `bcbits.com` host. The extension page fetches the bytes itself, the same exception D44 made for covers: it's Crater's own page, not a content script, so §5's CORS problem doesn't apply once the host is permitted, and an MP3 can't cross the message bus efficiently.
  - **Checked in phase 2** (`curl -I` on a live stream URL, 2026-12-07): `t4.bcbits.com` serves the MP3 itself (HTTP 200, `audio/mpeg`, no redirect) with no CORS header. The export asks for one more optional host permission, `https://t4.bcbits.com/*`, next to the `f4` one, on the export click, which is a user gesture. A `*.bcbits.com` wildcard was dropped: it would have asked existing users for cover art again.
  - **Declined:** the maintainer's pick, 2026-12-07 (relayed by the coordinator), asked what happens if that permission is declined: "Stop with a message (Recommended)". The export stops, explains that the sound needs the permission and offers to ask again. It never saves a silent video.
  - The URL is resolved just before export through the existing `getWrappedAudio` (it expires), so export plays the same track the slide played.

## Size and time (measured 2026-12-07)

- **Size:** about 10 MB per 15 s slide (H.264 High at about 5.2 Mbps, AAC-LC 44.1 kHz stereo at about 125 kbps). Instagram re-encodes anyway.
- **Time:** about 5 s for a 15 s slide with covers in the test browser, track download included. The muxer, `mediabunny`, is a lazy-loaded chunk of about 760 KB.
- **Sound:** a sample measured a mean volume of −10.4 dB and peaks at 0 dB with `ffmpeg volumedetect`, so the music is baked in.

## States

Idle → preparing (the track) → rendering N % (cancel) → saved (D45's save path) | no sound (permission declined: a message with "Ask again") | error (no encoder support, track failed, render failed). The logic lives in `useSlideVideo` and pure modules (`slideVideo.ts`: timeline, envelope and frame CSS; `slideMusic.ts`: decode and mix); `renderSlideVideo.tsx` draws and encodes; `VideoToast` shows the states.

## As built, after the maintainer's rounds (2026-12-07)

- **One Save button** opens a small menu: Image (D45) or Video. The maintainer: "instead of having two buttons, one for image and one for the video, let's just have the save button, which will open a small, like let's say, drop down where you can select video or image." The menu is `src/ui/Menu`, dark on Wrapped, opening to the right of the controls; opening it pauses the story.
- **The track line is in the video:** "let's include that track information which we have in the header in the exported video as well." Every frame carries the now-playing line ("Title — Artist" with its bars). The PNG leaves it out: a still has no sound.
- **Each frame** holds every CSS animation at its time (paused, delay moved back) and drives the count-ups from the same clock, then goes through D45's `foreignObject` path.
- **Settled:** the maintainer, 2026-12-07: "settled, merge it".
