# Moneta (React Native)

A demo banking app for iOS and Android, built with Expo and React Native. **All data is mock data. There is no real bank and no real money.**

**Status:** the foundation and sign-in are done. A person signs in to a mock bank, the session renews itself, and an app lock, off until the person turns it on, asks for the face, the finger or the passcode of the phone. Settings has the language, the appearance and the lock. English and Arabic switch inside the app without a restart, and the layout turns with them. The other three tabs are still empty. It has been run on an iOS simulator and an Android emulator, not on a real phone. The finished Swift version is [Moneta-iOS](https://github.com/Mahmod-mourad/Moneta-iOS).

**iOS**

![iOS: Settings in light English and dark Arabic, the design system in Arabic, and the keyboard below a field with an error](docs/screenshots/01-ios.png)

**Android**

![Android: Settings in light English and dark Arabic, the design system in Arabic, and the keyboard below a field with an error](docs/screenshots/01-android.png)

## Run it

Needs Node 26 (or 24.3 and newer 24), pnpm 10, and Xcode or the Android SDK.

```bash
pnpm install
pnpm ios       # or: pnpm android
```

Both start a development build. The first one downloads a lot, see [Toolchain](docs/TOOLCHAIN.md).

The app signs in to a small mock bank, a Node project of mine (`Moneta-Mock-API`) that is not published yet. Start it first, in its folder:

```bash
PORT=3111 npm start
adb reverse tcp:3111 tcp:3111   # Android only
```

The demo person is `demo@moneta.test` with the password `moneta-demo-pass`. `EXPO_PUBLIC_BANK_URL` points the app at another address. In a release build the app starts only with an `https://` address. No release build has been made yet.

## Checks

```bash
pnpm check           # types, lint, format, architecture, size of native files, translations, tests
pnpm check:selftest  # breaks each rule of this project on purpose, fails if one stays silent
pnpm bundle:gallery  # fails if the development gallery is in a production bundle
pnpm e2e ios .maestro/language.yaml  # one Maestro flow, or: android
```

The flows need Maestro, the mock bank, a running `pnpm start`, and a simulator named "Moneta RN" or an emulator named "moneta". They never touch another device.

## Decisions

- [001 Features first, with borders that a script checks](docs/adr/001-feature-first-with-checked-borders.md)
- [002 Dependencies are wired by hand, one typed context per feature](docs/adr/002-dependencies-by-hand.md)
- [003 The language and the layout direction change in place, without a restart](docs/adr/003-language-switch-in-place.md)
- [004 The four tabs are the native tab bar](docs/adr/004-native-tabs.md)
- [005 The look of the design system is checked on gallery screenshots](docs/adr/005-screenshots-guard-the-design-system.md)
- [006 Our own API client](docs/adr/006-own-api-client.md)
- [007 Requests share one token renewal, and a request stays in its session](docs/adr/007-one-renewal-per-session.md)
- [008 Tokens live in the Keychain and the Keystore, and end with the installation](docs/adr/008-where-secrets-live.md)
- [009 The lock takes the app away instead of covering it](docs/adr/009-app-lock.md)

## License

All rights reserved. You may read the code, not reuse it. See [LICENSE](LICENSE).
