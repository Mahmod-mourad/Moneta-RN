# Builds

Nothing is in a store. There is no paid Apple account and no Play account, so there is no TestFlight, no internal track and no push certificate.

| Build       | How                                                                                        | Bank                       | Where it can run                   |
| ----------- | ------------------------------------------------------------------------------------------ | -------------------------- | ---------------------------------- |
| Development | `pnpm ios`, `pnpm android`                                                                 | the mock bank, `localhost` | simulator, emulator                |
| Release     | `EXPO_PUBLIC_BANK_URL=https://… expo run:… --configuration Release` or `--variant release` | that address, `https` only | simulator, emulator, Android phone |
| Demo        | `EXPO_PUBLIC_DEMO=1` and a release build                                                   | inside the app             | simulator, emulator, Android phone |

## The demo on GitHub

The workflow [Demo](../.github/workflows/demo.yml) builds the demo for both platforms, opens each on a device of GitHub, and keeps the results with the run for a while. It runs by hand, or for a branch called `ci/…`. The files of a run:

- `moneta-demo-android`: an APK for phones (arm64) and emulators (x86_64). It is signed with the debug key that everybody has. Good for trying, not for a store.
- `moneta-demo-ios-simulator`: `xcrun simctl install booted "Moneta Demo.app"` after unpacking.
- `android-pictures`, `ios-pictures`: what the app looked like there.

[ADR 018](adr/018-demo-with-a-bank-inside.md) says what the demo proves and what it does not.

## Before a real release

- A signing key of our own for Android, kept outside of the repository. A paid account for iOS.
- A new `version` in `app.config.ts`, and a build number that goes up.
- The source maps of exactly that build, or the places in an error report cannot be read.
- The [checks by hand](manual-checks.md), on real phones.
