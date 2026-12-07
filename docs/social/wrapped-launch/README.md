# Crater Wrapped launch post (personal account)

A small, casual carousel for the maintainer's **personal** Instagram, posted once Wrapped is live: your Bandcamp Wrapped is out, it lives in Crater, here's a peek. Brief of 2026-12-07: small, personal, fun; a preview, not everything; no shared closing slide, no logo-heavy backgrounds. Same day, in order: a launch with "try it now", not a teaser; the news, not "I made"; then slide-1 option 4, names capitalised, Crater's dark blue instead of yellow, tighter crops, no "306 records" slide, and the original "and ends with…" closing.

## Research: launch and "try it now" posts

- **The order that works for a launch carousel:** grab attention, build curiosity, show the value, then end on one clear action. Make the CTA name the exact step, not a generic "check it out". ([Metricool](https://metricool.com/instagram-carousels/), [PostEverywhere](https://posteverywhere.ai/blog/instagram-carousel-best-practices))
- **Links:** captions aren't clickable, so the CTA points to the link in bio. A pinned comment can repeat it. ([Buffer](https://buffer.com/library/instagram-marketing), [Sked Social](https://skedsocial.com/blog/launch-new-product-instagram))
- **Why Wrapped spreads:** it's personal and built to be shared. Showing your own result invites "what's mine?", and in one year about half the people who opened Spotify's shared it (company-reported). So lead with your own data, partly hidden, and hand over "go see yours". ([Sprout Social](https://sproutsocial.com/insights/spotify-wrapped/), [ADMA](https://adma.com.au/resources/personal-shareable-no-strings-attached-the-winning-formula-behind-spotify-wrapped))
- **Hook:** the first slide decides whether anyone swipes; open a question the slide doesn't answer. ([imagine.art](https://www.imagine.art/blogs/best-carousel-hooks))
- **Length:** vendor data likes 7–10 slides for how-tos, but a filler slide makes people stop swiping. For a light, personal post, 3–5 strong slides is better. ([SocialChamp](https://www.socialchamp.com/blog/carousel-slides))
- **Reels vs carousel:** on accounts under 10k followers, Reels reach about 3× more non-followers. Carousels get more saves and swipes from followers. ([Fanpage Karma](https://www.fanpagekarma.com/insights/instagram-format-reach/), [Buffer](https://buffer.com/resources/instagram-reach-engagement-analysis/))
- **Caption:** the first ~125 characters show before "more", so the launch and the CTA go first. ([Sendible](https://www.sendible.com/insights/instagram-character-limit))
- **Hashtags:** 3–5 focused tags plus plain keywords in the caption; Instagram search reads caption text. ([Digital Applied](https://www.digitalapplied.com/blog/instagram-limits-hashtags-5-organic-reach-strategy-2026))
- **Timing:** sources disagree. Buffer: Thu 9:00 or Wed 12:00, weekends weakest. Sprout: weekday afternoons. Wrapped is only up until 31 January, so post early in December. ([Buffer](https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram), [Sprout](https://sproutsocial.com/best-times-to-post/instagram-media))
- **Nothing official to compete with:** Bandcamp has no Wrapped; only fan-made ones exist. ([macwright](https://macwright.com/2024/12/06/bandcamp-wrapped), [BC Wrapped](https://www.producthunt.com/products/bc-wrapped))

## What it keeps and breaks from the Crater style ([../README.md](../README.md))

- **Kept:** Archivo, 4:5 at 1080 × 1350, 72px margins, short plain copy in second person.
- **Colours:** Wrapped's own palette throughout: yellow `#f2cf4a` (slide 1), cream `#f3ede2` (2, 5), sky `#4aa3cf` (3, 6), coral `#f0674a` (4, and stickers). No two neighbours share a background.
- **Dropped:** the logo lockup, the shared "Free. No account." closing slide.
- **Instead:** lowercase headlines with names capitalised (Bandcamp, Crater, Wrapped, Chrome, Firefox), screen crops (tilted on 1, 2, 3 and 5, straight on 4, so 4 and 5 don't look alike), stickers for the jokes, and a clean install slide to close.
- **Contrast:** ink text on every background (at least 5.9:1). White on that sky is only 2.8:1, so the sky slides use ink too. Stickers use ink on yellow and coral; the two round coral stickers use white at a large, bold size.
- **Sources:** each screen is the app's own Save → Image (1080 × 1920, full-bleed: no frame, progress bar or controls), so crops can use the full width. `data-crop` on each card in [slides.html](slides.html) is the exact source box.

## The carousel: 6 slides

Only the source is in git (like the Stacks template). The rendered PNGs, `01-s1.png` … `06-s6.png`, are in `~/Downloads/crater-wrapped-launch/`; `node render.mjs png` rebuilds them into `png/` (gitignored). "Section" is the slide's `id` in [slides.html](slides.html).

| # | Section | Background | Headline | Content |
|---|---|---|---|---|
| 1 | `s1` | yellow | your Bandcamp Wrapped is out. it lives in Crater | "free for Chrome and Firefox. here's a peek →" over the app's first story slide (Midnight background, "A good year for digging", 306) and "Your sound"; coral round sticker "made from your buys" on the right card |
| 2 | `s2` | cream | it counts what you put back into the music | The money slide (Sunshine background) with the real amounts: "You put €664 back into the music", "234 artists · 170 labels", the coin crate; sticker "worth every coin" |
| 3 | `s3` | sky | it finds the record nobody else has | Deepest cut, with "the only owner", then "(still can't believe I'm the only one)" |
| 4 | `s4` | coral | it spots the fan who digs most like you | Crate mate on a straight card; their avatar, name, handle and crate label blurred; the crop runs past "49 releases you both bought this year" so the number is whole; yellow sticker "blurred. they didn't sign up for this" |
| 5 | `s5` | cream | and the labels you kept going back to | "Labels you supported", closer crop: the app's own line ("You backed Kalahari Oyster Cult 6 times, about €17 in all") and the top 3 labels; coral round sticker "6 times this year" |
| 6 | `s6` | sky | get your Bandcamp Wrapped | One receipt-style paper card: 1 Install Crater (bare Chrome and Firefox logos, "free for Chrome and Firefox") → 2 Open your Bandcamp profile ("the page with your collection") → 3 Click the **Wrapped ↗** tab ("and press Start"), on dashed dividers, then "link in bio · Chrome Web Store · Firefox Add-ons" at the foot of the card. The tab label is the real profile tab: a plain Bandcamp-blue `#1da0c3` pill with a new-tab arrow |

The headlines run as one sentence: it counts, it finds, it spots, and the labels. There's no "show me yours" any more, and no hint about waiting for the first sync: it's fine if the tab shows up a bit later. The money sticker says "worth every coin", since the amounts show. The logos are the marks from the installed Chrome and Firefox apps with their tiles cut away. The install steps are in sentence case, which reads more like instructions, and say "Click", since Crater runs in a desktop browser.

**Naming:** Spotify holds the "Wrapped" mark. Slide 1 says "Bandcamp Wrapped", as picked; if that's ever questioned, "your year in records is ready. it lives in Crater" is the swap that keeps the rest intact.

## Caption

Final, written by the maintainer (2026-12-07). Paste it as is; a copy is in `~/Downloads/crater-wrapped-launch/caption.txt`.

```text
Your Bandcamp Wrapped is out 🎉 install Crater (link in bio), open your Bandcamp profile, click Wrapped.

free for Chrome and Firefox (update it if you already have it). it's up until 31 January.

#bandcamp #wrapped #bandcampwrapped #digging #electronicmusic
```

Hashtags stay lowercase, as people search them.

**Links for the bio** (from the repo README): [Chrome Web Store](https://chromewebstore.google.com/detail/crater-%E2%80%93-music-discovery/jnanpoeopeedaedanphfddhhipebaaek) · [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/crater-bandcamp/). Pin a comment repeating them, plus "already have Crater? update it, then refresh your Bandcamp profile".

## Posting

- Carousel only, no Reel (maintainer, 2026-12-07).
- Only once the Wrapped release is live in both stores, so "try it now" works on day one.
- Weekday late morning or lunch in the followers' time zone, e.g. Wed–Thu 9:00–12:00, early in December.
- Before posting, set file dates in slide order (see [../README.md](../README.md), "Making one", step 6).

## Rebuild

`src/` links to `~/Downloads/crater-wrapped-preview/` (the app's Save → Image PNGs, renamed: `01-your-year-in-records`, `08-your-sound`, `02-you-backed-the-music`, `03-your-deepest-cut`, `09-crate-mate-of-the-year`, `05-labels-you-supported`), `fonts/Archivo.ttf` as in the main style guide, and `npm i playwright-core` here (it uses the installed Chrome). Then `node render.mjs png` writes the six PNGs to `png/`, which git ignores; copy them to `~/Downloads/crater-wrapped-launch/` to post. Crops and blur boxes are `data-crop` / `data-blur` on each card in [slides.html](slides.html), in source pixels.
