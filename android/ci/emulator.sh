#!/bin/bash
# emulator.sh app.apk : installs the app on the running emulator, starts the game, plays a little, closes it and opens it again.
# The emulator draws without a graphics chip, so this shows that the app works, not how fast it is.
set -uo pipefail
P=io.github.itschoudhary.blockcity; mkdir -p emulator; bad=0
note() { echo "$(date +%T) $*" | tee -a emulator/report.txt; }
shot() { adb exec-out screencap -p > "emulator/$1.png"; }
wait_for() { for _ in $(seq 1 "$2"); do adb logcat -d -s BlockCity:* chromium:* AndroidRuntime:E 2>/dev/null | grep -q "$1" && return 0; adb shell pidof $P > /dev/null || { note "the app is gone ($(adb logcat -d | grep -a 'Killing.*'$P | tail -1 | cut -c1-200 | sed 's/.*Killing//')), opening it again"; adb shell am start -W -n $P/.MainActivity > /dev/null; }; sleep 3; done; return 1; }
adb install -r "$1" || { note "FAIL: does not install"; exit 1; }
adb shell settings put global hide_error_dialogs 1; adb shell settings put secure immersive_mode_confirmations confirmed; adb shell media volume --stream 3 --set 0 > /dev/null 2>&1
adb shell dumpsys package com.google.android.webview | grep -m1 versionName | tee -a emulator/report.txt
sleep 75; adb logcat -c; # a new emulator first updates its own Google services and closes apps while doing so
 adb shell am start -W -n $P/.MainActivity | grep -E "Status|TotalTime" | tee -a emulator/report.txt
sleep 6; shot 1-loading
if wait_for "READY" 170; then note "the game has started: $(adb logcat -d -s BlockCity:* | grep READY | tail -1 | cut -c1-260)"; else note "FAIL: the game did not start"; bad=1; fi
sleep 4; shot 2-menu
S=$(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1); note "screen $S"
adb shell input keyevent KEYCODE_BACK; sleep 2; adb shell pidof $P > /dev/null && note "one back press in the main menu: still open" || { note "FAIL: one back press closed the app"; bad=1; }
adb logcat -d > emulator/log.txt; grep -E "BlockCity|chromium|AndroidRuntime|FATAL|lowmemory" emulator/log.txt | cut -c1-400 | tail -120 > emulator/log-short.txt
grep -q "FATAL EXCEPTION" emulator/log.txt && { note "FAIL: the app crashed"; bad=1; }
[ -f android/ci/play.sh ] && . android/ci/play.sh
exit $bad
