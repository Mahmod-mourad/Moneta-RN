# Moneta (React Native)

A demo banking app for iOS and Android, built with Expo and React Native. **All data is mock data. There is no real bank and no real money.**

**Status:** the project was just set up. It shows one placeholder screen, with an answer from a small native module in Swift and Kotlin. The finished Swift version is [Moneta-iOS](https://github.com/Mahmod-mourad/Moneta-iOS).

## Run it

Needs Node 24.3 or newer, pnpm 10, and Xcode or the Android SDK.

```bash
pnpm install
pnpm ios       # or: pnpm android
```

Both start a development build. The first one downloads a lot, see [Toolchain](docs/TOOLCHAIN.md). The app has been run on an iOS simulator and an Android emulator, not on a real phone.

## Checks

```bash
pnpm check           # types, lint, format, architecture, size of native files, tests
pnpm check:selftest  # breaks every rule on purpose and fails if a check stays silent
```

## Decisions

- [001 Features first, with borders that a script checks](docs/adr/001-feature-first-with-checked-borders.md)

## License

All rights reserved. You may read the code, not reuse it. See [LICENSE](LICENSE).
