#!/usr/bin/env bash
# Runs inside the Android emulator step of the "Android checks" workflow, with the emulator booted and adb connected.
# Installs the debug build, records logcat, runs every check and keeps the exit code for a later step, so the report
# is published even when checks fail. Every adb call has a time limit: a dead emulator must never hang the job.
set -u
OUT="${OUT:-out/android-checks}"
mkdir -p "$OUT"
echo 1 > "$OUT/exit-code"

# adb with a time limit (adb waits for ever for a device that has gone away).
a() { timeout "${T:-30}" adb "$@"; }

T=120 a wait-for-device
# Wait for the package manager and the launcher to be really ready (a cold boot can report "booted" early).
for i in $(seq 1 60); do
  if a shell pm list packages >/dev/null 2>&1 && [ "$(a shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; then break; fi
  sleep 2
done
a shell input keyevent KEYCODE_WAKEUP || true
a shell wm dismiss-keyguard || true
a shell settings put global window_animation_scale 0 || true
a shell settings put global transition_animation_scale 0 || true
a shell settings put global animator_duration_scale 0 || true
# Keep the screen on for the whole run.
a shell svc power stayon true || true
a shell wm size || true
a shell wm density || true

# Logcat goes straight to a file on the runner from the start, so it survives the emulator going away. It stops on
# its own when the device disappears.
a logcat -c || true
adb logcat -v time > "$OUT/logcat.txt" 2>&1 &
LOGCAT_PID=$!

# The runner's memory and the emulator process, every 10 s, also kept on the runner.
(
  while true; do
    echo "== $(date -u +%T) $(free -m | awk '/Mem:/ {print "used " $3 " MB, free " $4 " MB, available " $7 " MB"}') | $(ps -o rss=,pcpu= -C qemu-system-x86_64 2>/dev/null | awk '{print "emulator RSS " int($1/1024) " MB, CPU " $2 "%"}')"
    sleep 10
  done
) > "$OUT/host-memory.txt" 2>&1 &
MEM_PID=$!

echo "Installing the debug APK"
T=180 a install -r "$DEBUG_APK" || { sleep 10; T=180 a install -r "$DEBUG_APK"; }

RELEASE_ARGS=()
if [ -n "${RELEASE_APK:-}" ] && [ -f "$RELEASE_APK" ]; then RELEASE_ARGS=(--release-apk "$RELEASE_APK"); fi
ONLY_ARGS=()
if [ -n "${ONLY:-}" ]; then ONLY_ARGS=(--only "$ONLY"); fi
if [ -n "${GROUP:-}" ]; then ONLY_ARGS+=(--group "$GROUP"); fi
if [ "${SEED:-}" = "true" ]; then ONLY_ARGS+=(--seed); fi

timeout "${CHECKS_TIMEOUT:-95m}" node e2e-android/run.mjs --mode android --out "$OUT" "${RELEASE_ARGS[@]}" "${ONLY_ARGS[@]}"
echo $? > "$OUT/exit-code"
# Mark a lost emulator, so the workflow can run this group again on a new one.
if [ "$(a get-state 2>/dev/null | tr -d '\r')" != "device" ] || grep -q '"Emulator lost"' "$OUT/results.json" 2>/dev/null; then
  echo "The emulator stopped during this group." > "$OUT/emulator-lost"
fi

kill "$LOGCAT_PID" "$MEM_PID" 2>/dev/null || true
a logcat -d -b crash > "$OUT/logcat-crash.txt" 2>&1 || true
# The runner's side, for when the emulator itself stops: is it still there, and did the host run out of memory?
{
  echo "adb devices:"; a devices
  echo; echo "Emulator processes:"; pgrep -af 'qemu|emulator' || echo "none"
  echo; echo "Memory:"; free -m
  echo; echo "Emulator crash reports:"; ls -laR /tmp/android-runner/emu-crash-* 2>/dev/null | tail -30 || echo "none"
  echo; echo "Kernel messages about killed processes:"; timeout 30 sudo dmesg 2>/dev/null | grep -iE 'oom|killed process|qemu|segfault' | tail -20 || true
} > "$OUT/host.txt" 2>&1

# The same evidence in the job log, readable even when publishing fails.
echo "::group::Runner side"; cat "$OUT/host.txt"; tail -40 "$OUT/host-memory.txt"; echo "::endgroup::"
echo "::group::Logcat: crashes, app errors and the last 150 lines"
grep -E 'FATAL|AndroidRuntime|ANR in|chromium.*(CRASH|crash|OOM)|lowmemorykiller|lmkd|Out of memory|Kill|kill|died|SIGSEGV|Fatal signal|cr_|Capacitor/Console' "$OUT/logcat.txt" | tail -150 || true
echo "-----"
tail -150 "$OUT/logcat.txt"
echo "::endgroup::"
exit 0
