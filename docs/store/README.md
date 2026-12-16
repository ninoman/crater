# Chrome Web Store visuals

The listing's five screenshots (1280×800), promo tile (440×280) and marquee (1400×560), settled 2026-12-16. The text is in [../store-listing.md](../store-listing.md). Only the source is in git, as with `docs/social/`.

- [mockups.html](mockups.html): every image as a frame, picked with `?f=<name>` (`01-dig-deeper` … `05-wrapped`, `promo-tile-440x280`, `marquee-1400x560`). Paper background, tilted white-bordered cards, round stickers; Archivo as in the social posts.
- [render.sh](render.sh): renders all frames into `png/` with Playwright's Chrome for Testing, as 24-bit PNGs without alpha. `ONLY="01-dig-deeper"` renders one.
- [index.html](index.html): the review page (text plus images), published as an artifact.

## Sources (gitignored)

`src/` holds the stills, `fonts/Archivo.ttf` the font ([Google Fonts](https://github.com/google/fonts/raw/main/ofl/archivo/Archivo%5Bwdth,wght%5D.ttf)). A copy of `src/` and the final PNGs are in `~/Downloads/crater-store-listing/` (`source/` for the stills).

| File | What | How it was made |
|---|---|---|
| `live-also.png`, `live-artist.png`, `live-label.png` | The Dig deeper sidebar's Also bought, Artist and Label tabs, 1400×1000 at 1x | D60 live check; the focus ring on the Label tab painted out |
| `cap-mates.png`, `cap-foryou.png`, `cap-tags.png` | Crate mates, For you, and the collection filtered by ambient or deep techno ("any") | Test browser at 1280×800 with 2x pixels over CDP, scrolled to the profile tabs; fan names and avatars blurred with CSS, Crater's floating Stack button hidden |
| `w-01…`, `w-02…`, `w-08…` | Three Wrapped slides | Wrapped's own Save → Image (1080×1920) |
| `crate-mates.png` | The cover strip on the promo tile | `docs/media/crate-mates.png` |
| `icon-128.png` | Logo | `public/icons/` |

Retake stills only with the test-browser lock. Keep fan names blurred, and never show a real crate mate's name (Wrapped's "crate mate of the year" slide is left out for that reason).
