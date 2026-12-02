# Social posts: style and how to make them

How the Instagram carousels are built, so the next one looks the same. The Stacks post (Nov 2026) is the reference; its slide file is [template/carousel.html](template/carousel.html).

## Format

- **Feed carousel, 4:5, 1080 × 1350.** Stills are PNG; screen recordings are short MP4 loops (H.264, 30 fps, 4–11 s each).
- One feature per slide: headline, one or two sentences, then the recording.
- Captions sit on the slide and are visible from the first frame. Clips start moving at once: Instagram loops them, so fade-ins flash on every loop.
- 8 slides worked: cover, one slide per step, closing slide. Extra "good to know" points go in the post caption, not a sparse slide.

## Type

**Archivo** (Omnibus-Type, Google Fonts), normal width (`font-stretch: 100%`).

| Part | Weight | Size (1080 canvas) | Letter-spacing | Line-height |
|---|---|---|---|---|
| Headline, text above recording | 800 | 92px (cover 100px) | −0.02em | 0.98 |
| Headline, text beside recording | 800 | 84px | −0.02em | 0.98 |
| Closing headline | 800 | 116px | −0.03em | 0.92 |
| Body | 500 | 34px (closing slide 38px) | +0.01em | 1.32 |
| Kicker ("New in Crater") | 600 | 32px | −0.01em | — |
| Logo wordmark "Crater" | 700 | 36px | −0.01em | — |
| "Links in my bio" | 800 | 46px | −0.015em | — |
| Line under it | 500 | 31px, one line | +0.01em | 1.25 |

Get the font from `https://github.com/google/fonts/raw/main/ofl/archivo/Archivo%5Bwdth,wght%5D.ttf` into `template/fonts/Archivo.ttf`.

## Colour

| Token | Value | Use |
|---|---|---|
| Blue | `#1f9fc6` | Background of every other slide; accent on dark slides |
| Dark | `#101417` | Background of the other slides |
| Ink | `#0f1418` | Text on blue; the logo square on blue |
| Paper | `#ffffff` | Text on dark |
| Dim | `#c2c9cf` | Body text on dark |

- Slides alternate **blue / dark**, ending on dark. Never two of the same in a row.
- Logo: blue square with white C on dark slides, ink square with white C on blue slides.

## Layout

- Margins 72px all round. Logo lockup top-left at y 64 (44px icon, 14px gap, wordmark).
- **Text above recording** (pages, collection): text from y 170, the recording card starts 52px under the last line of text and runs to 72px from the bottom.
- **Text beside recording** (sidebar shots): text in a 440px column on the left, vertically centred; sidebar card 448px wide on the right, its height matching the sidebar's own shape.
- **Cover:** blue, kicker + question headline + one line, two screenshots side by side under the text (release art, Crater sidebar). A quiet "swipe →" top-right, no boxed button, no white panel. Gentle, not salesy.
- **Closing slide:** dark. "Free. / No account. / Nothing leaves your browser.", the open-source line, then Chrome and Firefox icons with "Links in my bio" and "Or search “Crater” in your browser’s extension store" on one line.

## Recordings in slides

- Card: black behind the recording (never white), shadow `0 30px 70px rgba(0,0,0,.35)`.
- **Sidebar shots show only the sidebar.** Crop to the sidebar's box in the recording, not a guess: at 1440 × 900 with 2x pixels it was x 2129–2847, y 194–1732. Round the card corners 8px to match.
- **Page shots** start on the whole page, then fly into the sidebar over about 2 s (zoom eased in log space). End at a zoom where the button being clicked sits well inside the card, not on its edge.
- Every click must be on screen: the camera finishes moving before the cursor heads to the button, and the click plays at normal speed. Speed up only repetitive parts (2.5x for ticking several releases).
- Release names and covers in recordings are real ones from the test profile.

## Copy voice

Short, plain, second person. Headlines say what you do ("Start a stack", "Add as many as you like", "Every pick shows why"); the sentence under it says how ("Open another release and hit Add this release"). Explain any number shown on screen ("“via 3 of 4” means buyers of three of your four records own it").

## Making one

1. `pnpm build:dev`, then `scripts/test-browser.sh` to open the test browser with the extension (debug port 9222).
2. In `template/`: `npm i playwright-core`, add `fonts/Archivo.ttf`, put ffmpeg on the PATH.
3. Record: adapt [template/record.mjs](template/record.mjs) (URLs and clicks) and run it. It drives the test browser and saves one screenshot per frame at 2x into `rec/`, with synthetic 30 fps timestamps and named marks in `rec/meta.json`. That makes cursor moves and scrolls perfectly smooth. It clears the focus ring and draws its own cursor.
4. Edit slides and clip timings in `carousel.html` (`CLIPS` maps each slide to a span between marks, a camera and an optional speed).
5. `node render.mjs preview` for stills of every slide, then `node render.mjs all out` for the final PNGs and MP4s. `ONLY=add,final` renders just those slides.
6. Before AirDropping, set file dates in slide order, or the phone reorders them: `touch -t` one minute apart, and for MP4s also `ffmpeg -c copy -metadata creation_time=…`.

The template also holds layouts not used in the last post: two other covers (`cover-b`: text left, sidebar right; `cover-c`: wide screenshot on top, text below) and a list slide (`know`).
