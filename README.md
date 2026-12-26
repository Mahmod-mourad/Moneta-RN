# Moneta (React Native)

A demo banking app for iOS and Android, built with Expo and React Native. **All data is mock data. There is no real bank and no real money.**

**iOS**

![iOS: signing in, the balances, all transactions in one list, the filter in dark Arabic, and one transaction](docs/screenshots/03-ios.png)

**Android**

![Android: the same five screens](docs/screenshots/03-android.png)

**Status:** sign-in, app lock, balances and transactions are done. The Transfer tab is still empty. It was run on simulators with iOS 26 and 27 and on emulators with Android 7, 10 and 14, not on a real phone. The same app in Swift, which is finished, is [Moneta-iOS](https://github.com/Mahmod-mourad/Moneta-iOS).

## What it does

|                                |                                                                                                                                      | Read more                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| **One list of all accounts**   | The bank pages each account on its own. The list stops where the data of one account ends, so it never hides a missing month         | [ADR 011](docs/adr/011-one-list-without-holes.md)     |
| **Search and filter**          | The bank searches, and an old answer never replaces a newer one. Filters and order are SQL on the phone                              | [ADR 011](docs/adr/011-one-list-without-holes.md)     |
| **Works without a connection** | Screens read from SQLite and the network only fills it. What is old says how old it is                                               | [ADR 010](docs/adr/010-sqlite-one-file-per-person.md) |
| **10,200 rows**                | Scrolled in release builds on both platforms and compared with `FlatList`                                                            | [Performance](docs/performance.md)                    |
| **One session**                | Ten requests that need a new token share one renewal, and none goes out in the name of the next person                               | [ADR 007](docs/adr/007-one-renewal-per-session.md)    |
| **App lock**                   | Face, finger or the passcode of the phone. The cover in the app switcher and the clock are a small native module in Swift and Kotlin | [ADR 009](docs/adr/009-app-lock.md)                   |
| **English and Arabic**         | Changed in the app without a restart, and the layout turns with the language                                                         | [ADR 003](docs/adr/003-language-switch-in-place.md)   |

Money is never a JavaScript `number`: amounts are whole cents in a `bigint` (`src/core/money.ts`).

## Architecture

Feature-first, with five layers whose borders a script checks. Screens read from SQLite and the network only fills it. Diagrams of the layers, the token renewal, the saved data and the app lock are in [Architecture and system design](docs/architecture.md).

```mermaid
flowchart LR
  UI[Screens] --> S[Services] --> D[Domain]
  S -. port .-> R[Data]
  R --> DB[(SQLite)]
  R --> API[API client] --> Bank[Mock bank]
  UI --> DS[Design system]
```

**Stack:** Expo SDK 58, React Native 0.88, TypeScript (strict), Expo Router, TanStack Query, zod, expo-sqlite, FlashList, i18next, Jest with Testing Library, Maestro, GitHub Actions, and a native module of its own in Swift and Kotlin.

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

The demo person is `demo@moneta.test` with the password `moneta-demo-pass`. `EXPO_PUBLIC_BANK_URL` points the app at another address. A release build starts only with an `https://` address.

## Checks

```bash
pnpm check           # types, lint, format, architecture, size of native files, translations, tests
pnpm check:selftest  # breaks each rule of this project on purpose, fails if one stays silent
pnpm bundle:gallery  # fails if the development gallery is in a production bundle
pnpm e2e ios .maestro/transactions.yaml  # one Maestro flow, or: android
```

The flows need Maestro, the mock bank, a running `pnpm start`, and a simulator named "Moneta RN" or an emulator named "moneta". They never touch another device. What only a person with a phone can answer is a list of its own, and still open: [manual checks](docs/manual-checks.md).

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
- [010 Saved data lives in SQLite, in one file that belongs to one person](docs/adr/010-sqlite-one-file-per-person.md)
- [011 One list of all accounts, and it never has a hole](docs/adr/011-one-list-without-holes.md)

## Known limits

- The bank searches in English only, so an Arabic word finds nothing.
- With the largest text of Android the system's tab bar cuts "Transactions" short. A new text size changes the header and the tab names only when the app starts again.
- On Android the calendar and the search field follow the language of the phone, not the one chosen in the app.
- What was typed, a search and a filter are lost when the lock closes.
- No certificate pinning, and the file on the phone is not encrypted by the app itself.

## License

All rights reserved. You may read the code, not reuse it. See [LICENSE](LICENSE).
