#!/bin/zsh
# usage: tools/test/run.sh test.js outdir [electron flags...]   Runs a page script in the real game window and saves shots + log. Gives up after T_MAX seconds.
cd "${0:A:h}/../.."; T="$1"; D="$2"; shift 2; mkdir -p "$D"; rm -f "$D/log.txt"; cat tools/test/lib.js "$T" > "$D/run.js"
./node_modules/electron/dist/Electron.app/Contents/MacOS/Electron . --mute-audio --user-data-dir="$D/ud" --eval="$D/run.js" --shotdir="$D" --out="$D/log.txt" "$@" > /dev/null 2>&1 & P=$!
( sleep ${T_MAX:-100}; kill $P 2>/dev/null && echo "GAVE UP after ${T_MAX:-100}s" >> "$D/log.txt" ) & K=$!
wait $P 2>/dev/null; pkill -P $K 2>/dev/null; kill $K 2>/dev/null; grep -v "^LOADED\|^SHOT\|Electron Security\|^$\|Policy set\|this app to\|For more info\|electronjs.org\|This warning\|once the app" "$D/log.txt" | head -${LINES_MAX:-60}
