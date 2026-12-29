# part of emulator.sh, only for the test version of the app (it allows looking inside): plays a little with real touches
PID=$(adb shell pidof $P | tr -d '\r'); if [ -n "$PID" ] && adb shell run-as $P true 2>/dev/null; then # only our own test build may be looked into; the emulator opens that door for the published app too
  adb forward tcp:9222 localabstract:webview_devtools_remote_$PID > /dev/null; node android/ci/play.mjs first || bad=1
  adb shell am force-stop $P; adb shell cmd connectivity airplane-mode enable; note "now without internet"; sleep 3; adb logcat -c; adb shell am start -W -n $P/.MainActivity > /dev/null; if wait_for "READY" 170; then
    PID=$(adb shell pidof $P | tr -d '\r'); adb forward tcp:9222 localabstract:webview_devtools_remote_$PID > /dev/null; node android/ci/play.mjs second || bad=1
  else note "FAIL: the second start"; bad=1; fi
else note "published version: looking inside is not possible, as it should be"; wait_for "UPDATED\|no update" 40; note "$(adb logcat -d -s BlockCity:* | grep -E "UPDATE|no update|waits" | tail -1 | cut -c1-200)"
  if adb logcat -d -s BlockCity:* | grep -q UPDATED; then sleep 5; adb logcat -c; wait_for READY 170 && note "it runs with the new files: $(adb logcat -d -s BlockCity:* | grep READY | tail -1 | cut -c1-200)" || { note "FAIL: does not start with the new files"; bad=1; }; fi
  shot 3-published; fi
