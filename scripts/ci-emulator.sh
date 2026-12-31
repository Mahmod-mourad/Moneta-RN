#!/usr/bin/env bash
# Starts an Android emulator on a machine of GitHub and installs an app. Says why when it does not start.
set -euo pipefail

apk=$1
sdk="$ANDROID_HOME/cmdline-tools/latest/bin"
adb="$ANDROID_HOME/platform-tools/adb"
log="$RUNNER_TEMP/emulator.log"
image='system-images;android-34;default;x86_64'

echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' |
  sudo tee /etc/udev/rules.d/99-kvm.rules
sudo udevadm control --reload-rules
sudo udevadm trigger --name-match=kvm
df -h "$HOME"

# `yes` ends with an error when the other side has read enough.
(yes || true) | "$sdk/sdkmanager" --install "$image" emulator platform-tools >/dev/null
# The two tools do not agree by themselves on where phones are kept.
export ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"
echo no | "$sdk/avdmanager" create avd --name moneta --package "$image" --device pixel_6
"$ANDROID_HOME/emulator/emulator" -accel-check || true

nohup "$ANDROID_HOME/emulator/emulator" -avd moneta -no-window -no-audio -no-boot-anim -no-snapshot \
  -gpu swiftshader -memory 4096 >"$log" 2>&1 &
emulator=$!

for _ in $(seq 1 150); do
  if ! kill -0 "$emulator" 2>/dev/null; then
    echo 'The emulator ended by itself:'
    tail -n 40 "$log"
    exit 1
  fi
  booted=$(timeout 10 "$adb" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)
  if [ "$booted" = 1 ]; then
    timeout 180 "$adb" install "$apk"
    exit 0
  fi
  sleep 4
done
echo 'The emulator did not finish its start:'
"$adb" devices
tail -n 40 "$log"
exit 1
