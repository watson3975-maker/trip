#!/bin/bash
# Before every release: tools/release.sh <n>     (2.43 is n = 43)
# 1. writes the new version into index.html, sw.js and config.json   2. checks the CSS and the scripts
# 3. walks through every screen at phone size (tools/screens) and stops when parts overlap or text is cut off
# Then LOOK AT THE PICTURES in /tmp/screens/sheet-*.png yourself, commit and push. After big changes also run
# node tools/screens/run.mjs --all (small and big phone, flight day, landed, before the trip, without signal).
set -e; cd "$(dirname "$0")/.."; [ -n "$1" ] || { echo "version number missing, like: tools/release.sh 43"; exit 1; }
OLD=$(python3 -c "import json;print(json.load(open('config.json'))['v'])"); V=$(cat app.js index.html map.js shell.js ct-data.js ct.js ct-ui.js td.js | sha1sum | cut -c1-10)
sed -i "s/$OLD/$V/g" index.html sw.js
python3 -I - "$V" "$1" <<'P'
import json,sys,time
p='config.json'; c=json.load(open(p)); c['v']=sys.argv[1]; c['n']=int(sys.argv[2]); c['rel']=int(time.time()); open(p,'w').write(json.dumps(c))
P
[ "$(grep -l "$V" index.html sw.js config.json | wc -l)" = 3 ] || { echo "the version is not the same everywhere"; exit 1; }
node tools/check-css.mjs; for f in app.js sw.js shell.js map.js ct-data.js ct.js ct-ui.js td.js; do node --check $f; done
node tools/ct-test.mjs
node tools/screens/run.mjs
