#!/bin/bash
# Redraws the reminder pictures (bin/faces.json) from faces.js with headless Google Chrome. Only needed after changing them.
set -euo pipefail
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
"$CHROME" --headless=new --disable-gpu --no-first-run --user-data-dir="$TMP" --virtual-time-budget=10000 --dump-dom "file://$PWD/build.html" 2>/dev/null \
  | /usr/bin/python3 -c "import sys,re,html,json; t=re.search(r'<pre id=\"out\">(.*?)</pre>', sys.stdin.read(), re.S).group(1); d=json.loads(html.unescape(t)); json.dump(d, open('../../plugin/com.gauraangmalik.nudges.sdPlugin/bin/faces.json','w')); print(len(d['frames']), 'pictures')"
