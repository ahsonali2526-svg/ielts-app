#!/usr/bin/env bash
# Runs inside the Android emulator step of the "Android checks" workflow, with the emulator booted and adb connected.
# Installs the debug build, records logcat, runs every check and keeps the exit code for a later step, so the report
# is published even when checks fail.
set -u
OUT="${OUT:-out/android-checks}"
mkdir -p "$OUT"
echo 1 > "$OUT/exit-code"

adb wait-for-device
# Wait for the package manager and the launcher to be really ready (a cold boot can report "booted" early).
for i in $(seq 1 60); do
  if adb shell pm list packages >/dev/null 2>&1 && [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; then break; fi
  sleep 2
done
adb shell input keyevent KEYCODE_WAKEUP || true
adb shell wm dismiss-keyguard || true
adb shell settings put global window_animation_scale 0 || true
adb shell settings put global transition_animation_scale 0 || true
adb shell settings put global animator_duration_scale 0 || true
# Keep the screen on for the whole run.
adb shell svc power stayon true || true

adb logcat -c || true
adb logcat -v time > "$OUT/logcat.txt" 2>&1 &
LOGCAT_PID=$!

echo "Installing the debug APK"
adb install -r "$DEBUG_APK" || { sleep 10; adb install -r "$DEBUG_APK"; }

RELEASE_ARGS=()
if [ -n "${RELEASE_APK:-}" ] && [ -f "$RELEASE_APK" ]; then RELEASE_ARGS=(--release-apk "$RELEASE_APK"); fi
ONLY_ARGS=()
if [ -n "${ONLY:-}" ]; then ONLY_ARGS=(--only "$ONLY"); fi

node e2e-android/run.mjs --mode android --out "$OUT" "${RELEASE_ARGS[@]}" "${ONLY_ARGS[@]}"
echo $? > "$OUT/exit-code"

kill "$LOGCAT_PID" 2>/dev/null || true
adb logcat -d -b crash > "$OUT/logcat-crash.txt" 2>&1 || true
# The runner's side, for when the emulator itself stops: is it still there, and did the host run out of memory?
{
  echo "adb devices:"; adb devices
  echo; echo "Emulator processes:"; pgrep -af 'qemu|emulator' || echo "none"
  echo; echo "Memory:"; free -m
  echo; echo "Kernel messages about killed processes:"; sudo dmesg 2>/dev/null | grep -iE 'oom|killed process' | tail -20 || true
} > "$OUT/host.txt" 2>&1
cat "$OUT/host.txt"
exit 0
