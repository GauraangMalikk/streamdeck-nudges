#!/bin/bash
# Draws the plugin's icons from tools/icons.html with headless Google Chrome. Only needed after changing them.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT=plugin/com.gauraangmalik.nudges.sdPlugin/imgs
TMP=$(mktemp -d)
# The plugin icon (the Water face, enlarged) and the Next Track pictures are drawn separately; this draws the category icon.
for spec in category:28:category category:56:category@2x; do
  IFS=: read -r name px file <<< "$spec"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-first-run --user-data-dir="$TMP/profile" --default-background-color=00000000 \
    --force-device-scale-factor=1 --window-size=800,800 --screenshot="$TMP/shot.png" "file://$PWD/tools/icons.html#$name-$px" >/dev/null 2>&1
  sips -c "$px" "$px" "$TMP/shot.png" --out "$OUT/$file.png" >/dev/null
done
rm -rf "$TMP"
echo "icons drawn in $OUT"
