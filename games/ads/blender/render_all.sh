#!/bin/bash
# Render Greta's Space ads with Blender (macOS).
#   games/ads/blender/render_all.sh            # every ad
#   games/ads/blender/render_all.sh millbill   # just these
# Videos and posters go to games/ads/. Scratch files (icons, voices, audio)
# go to $ADS_BUILD, by default /tmp/gretas-space-ads.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
export ADS_BUILD="${ADS_BUILD:-/tmp/gretas-space-ads}"
mkdir -p "$ADS_BUILD/icons"

# Each game's icon.svg as a 512 px PNG, drawn by Quick Look.
for svg in "$REPO"/*/icon.svg; do
  name="$(basename "$(dirname "$svg")")"
  png="$ADS_BUILD/icons/$name.png"
  [ -f "$png" ] && continue
  tmp="$(mktemp -d)"
  # some icons say they are 120 px: make that 512 so Quick Look draws them big
  sed -E 's/(<svg[^>]*) width="[0-9.]+" height="[0-9.]+"/\1 width="512" height="512"/' "$svg" > "$tmp/$name.svg"
  qlmanage -t -s 512 -o "$tmp" "$tmp/$name.svg" >/dev/null 2>&1 || true
  [ -f "$tmp/$name.svg.png" ] && mv "$tmp/$name.svg.png" "$png"
  rm -rf "$tmp"
done

if [ $# -eq 0 ]; then
  set -- $("$BLENDER" -b --factory-startup -P "$HERE/make_ad.py" 2>/dev/null | sed -n 's/^games: //p')
fi
for game in "$@"; do
  echo "== $game"
  start=$(date +%s)
  "$BLENDER" -b --factory-startup -P "$HERE/make_ad.py" -- "$game" --out "$REPO/games/ads" > "$ADS_BUILD/$game.log" 2>&1 \
    || { echo "failed, see $ADS_BUILD/$game.log"; continue; }
  echo "   $(( $(date +%s) - start )) s, $(du -h "$REPO/games/ads/$game.mp4" | cut -f1)"
done
