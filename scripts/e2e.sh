#!/usr/bin/env bash
# Runs a Maestro flow on one platform. The development build must be installed and Metro running.
#   scripts/e2e.sh ios .maestro/launch.yaml
#   scripts/e2e.sh android .maestro/launch.yaml
# Uses the simulator called "Moneta RN" and the emulator called "moneta", never another one.
# The pictures a flow takes are below .expo/e2e/<platform>/<flow>/, in a folder with the date.
set -euo pipefail
platform="${1:?ios or android}"
flow="${2:?path of a flow}"
sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export MAESTRO_CLI_NO_ANALYTICS=1

case "$platform" in
  ios)
    device=$(xcrun simctl list devices booted | sed -nE 's/^ *Moneta RN \(([0-9A-F-]{36})\).*/\1/p' | head -1)
    ;;
  android)
    device=""
    for serial in $("$sdk/platform-tools/adb" devices | awk '/^emulator-.*device$/ {print $1}'); do
      name=$("$sdk/platform-tools/adb" -s "$serial" emu avd name | head -1 | tr -d '\r')
      [ "$name" = "moneta" ] && device="$serial"
    done
    [ -n "$device" ] && "$sdk/platform-tools/adb" -s "$device" reverse tcp:8081 tcp:8081 >/dev/null
    ;;
  *) echo "ios or android, not '$platform'" >&2; exit 2 ;;
esac
[ -n "$device" ] || { echo "The Moneta device for $platform is not running." >&2; exit 1; }
curl -sf --max-time 5 http://localhost:8081/status >/dev/null || { echo "Metro is not running: pnpm start" >&2; exit 1; }

maestro --device "$device" test --test-output-dir ".expo/e2e/$platform/$(basename "$flow" .yaml)" "$flow"
