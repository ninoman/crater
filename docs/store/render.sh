#!/bin/sh
# Renders every frame of mockups.html to png/<id>.png with headless Chrome (24-bit, no alpha, as the store wants).
cd "$(dirname "$0")"; mkdir -p png
CH="$HOME/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
for f in ${ONLY:-01-dig-deeper 02-crate-mates 03-for-you 04-tags 05-wrapped promo-tile-440x280 marquee-1400x560}; do
  case $f in promo*) s=440,280;; marquee*) s=1400,560;; *) s=1280,800;; esac
  "$CH" --headless --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=1 \
    --window-size=$s --virtual-time-budget=3000 --screenshot="$PWD/png/$f.png" "file://$PWD/mockups.html?f=$f" 2>/dev/null >/dev/null
  ffmpeg -loglevel error -y -i "png/$f.png" -pix_fmt rgb24 "png/$f.tmp.png" && mv "png/$f.tmp.png" "png/$f.png"
done
ls png
