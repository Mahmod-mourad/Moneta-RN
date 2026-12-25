# Moneta (React Native)

A demo banking app for iOS and Android, built with Expo and React Native. **All data is mock data. There is no real bank and no real money.**

**Status:** the project was just set up. It shows one placeholder screen. The finished Swift version is [Moneta-iOS](https://github.com/Mahmod-mourad/Moneta-iOS).

## Run it

Needs Node 24.3 or newer, pnpm 10, and Xcode or the Android SDK.

```bash
pnpm install
pnpm ios       # or: pnpm android
```

The JavaScript bundles build for both platforms. The native builds have not been run yet.

## Checks

```bash
pnpm check           # types, lint, format, architecture, size of native files, tests
pnpm check:selftest  # breaks every rule on purpose and fails if a check stays silent
```

## Decisions

- [001 Features first, with borders that a script checks](docs/adr/001-feature-first-with-checked-borders.md)
- [002 Dependencies are wired by hand, one typed context per feature](docs/adr/002-dependencies-by-hand.md)

## License

All rights reserved. You may read the code, not reuse it. See [LICENSE](LICENSE).
