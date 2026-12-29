# part of emulator.sh, only for the test version of the app (it allows looking inside): plays a little with real touches
PID=$(adb shell pidof $P | tr -d '\r'); if [ -n "$PID" ] && adb shell cat /proc/net/unix | grep -q "webview_devtools_remote_$PID"; then
  adb forward tcp:9222 localabstract:webview_devtools_remote_$PID > /dev/null; node android/ci/play.mjs first || bad=1
  adb shell am force-stop $P; adb shell cmd connectivity airplane-mode enable; note "now without internet"; sleep 3; adb logcat -c; adb shell am start -W -n $P/.MainActivity > /dev/null; if wait_for "READY" 130; then
    PID=$(adb shell pidof $P | tr -d '\r'); adb forward tcp:9222 localabstract:webview_devtools_remote_$PID > /dev/null; node android/ci/play.mjs second || bad=1
  else note "FAIL: the second start"; bad=1; fi
else note "published version: looking inside is not possible, as it should be"; adb shell input tap 560 420; sleep 25; shot 3-tap; fi
