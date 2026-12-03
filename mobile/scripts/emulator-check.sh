#!/usr/bin/env bash
# Installs the debug APK on the CI emulator, films the opening, and checks the native bridge from inside the live page.
APK="$1"; OUT="$2"; mkdir -p "$OUT"
PKG=com.pharmosia.app
adb wait-for-device
alive() { adb get-state >/dev/null 2>&1 || { echo "EMULATOR DIED"; exit 3; }; }
adb shell settings put global window_animation_scale 1
adb install -r -g "$APK" || exit 1
adb logcat -c
adb shell am start -n $PKG/.MainActivity
i=0
for t in 0.3 0.4 0.5 0.8 1 1.5 2 3 4 5 7; do
  sleep $t; i=$((i+1)); adb exec-out screencap -p > "$OUT/open_$(printf %02d $i).png"
done
alive
sleep 6; adb exec-out screencap -p > "$OUT/open_99_settled.png"; alive
PID=$(adb shell pidof $PKG | tr -d '\r')
echo "pid=$PID"
adb logcat -d | tail -6000 > "$OUT/logcat_opening.txt"
adb logcat -b crash -d > "$OUT/crash.txt" 2>&1
adb shell dumpsys activity exit-info $PKG | head -60 > "$OUT/exit_info.txt"
if [ -z "$PID" ]; then echo "APP NOT RUNNING after the opening"; cat "$OUT/exit_info.txt" | head -40; cat "$OUT/crash.txt" | tail -40; DIED=1; adb shell am start -n $PKG/.MainActivity; sleep 15; PID=$(adb shell pidof $PKG | tr -d '\r'); fi
adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
timeout 60 node mobile/scripts/bridge-check.mjs > "$OUT/bridge.json"; echo "bridge exit=$?"
cat "$OUT/bridge.json"
# The CI emulator draws with a software GPU at ~90% CPU; heavy animation there starves input (false ANRs).
# The interaction checks run with system animations off (the page then follows prefers-reduced-motion).
adb shell settings put global animator_duration_scale 0
adb shell settings put global transition_animation_scale 0
adb shell am force-stop $PKG; sleep 1
adb shell am start -n $PKG/.MainActivity; sleep 14
adb exec-out screencap -p > "$OUT/reduced_motion.png"
# the sign-in hand-back link reaches the app
adb shell am start -a android.intent.action.VIEW -d "pharmosia://auth?error=login" $PKG
sleep 4; adb exec-out screencap -p > "$OUT/deeplink.png"
# back button: on the sign-in screen the first press shows «press again to leave», the second puts the app away
adb shell input keyevent KEYCODE_BACK; sleep 1; adb exec-out screencap -p > "$OUT/back1.png"
sleep 3; adb exec-out screencap -p > "$OUT/back1_later.png"
adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | head -3
adb shell input keyevent KEYCODE_BACK; sleep 0.4; adb shell input keyevent KEYCODE_BACK; sleep 3; adb exec-out screencap -p > "$OUT/back2.png"
adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | head -3
adb logcat -d | tail -4000 > "$OUT/logcat.txt"
grep -E "backButton|appUrlOpen|AndroidRuntime|FATAL|Capacitor/Console" "$OUT/logcat.txt" | tail -60
adb shell dumpsys package $PKG | grep -E "versionName|versionCode|permission" | head -30
grep -q '"ok": *true' "$OUT/bridge.json" && [ -z "$DIED" ]
