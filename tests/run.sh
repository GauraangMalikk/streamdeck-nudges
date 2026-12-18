#!/bin/bash
# Every test, without touching Music, your calendar or Stream Deck: builds the helpers into a temporary folder, draws a
# label on a reminder picture, and runs the reminder rules and the key's gestures with a fake clock. Used by CI too.
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
echo "== build"
for h in SongCover Label NudgesCalendar; do xcrun swiftc -O "helpers/$h.swift" -o "$T/$h"; echo "ok    $h"; done
echo "== label"
png=$(/usr/bin/python3 -c "import json;a=json.load(open('plugin/com.gauraangmalik.nudges.sdPlugin/bin/faces.json'));print(a['frames'][a['clips']['Walk|a|0'][0]])")
"$T/Label" "{\"png\":\"$png\",\"text\":\"21° · sun 8:41\",\"color\":\"#ffd451\"}" > "$T/walk.png"
[ "$(sips -g pixelWidth "$T/walk.png" | tail -1 | awk '{print $2}')" = 144 ] && echo "ok    a 144 px picture with words"
echo "== plugin"
for f in plugin/*.sdPlugin/bin/*.js; do node --check "$f"; done
node --test tests/nudges.test.js
for f in plugin/*.sdPlugin/manifest.json config.example.json; do /usr/bin/python3 -m json.tool "$f" >/dev/null; done
echo "== all passed"
