# Moneta (React Native)

A demo banking app for iOS and Android, built with Expo and React Native. **All data is mock data. There is no real bank and no real money.**

[Architecture](#architecture) · [System design](#system-design) · [Performance](#performance) · [Quality and code review](#quality-and-code-review) · [Decisions](#decisions) · [Run it](#run-it)

**1,025 tests · 11 decision records · 11 end-to-end flows on both platforms · native code in Swift and Kotlin · CI with secret and vulnerability scans**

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

Code is grouped by feature, and inside a feature the calls go one way. A feature never imports another; the bootstrap connects them.

```mermaid
flowchart TB
  routes["src/app: routes only"] --> boot["src/bootstrap: wires everything"]
  boot --> P
  subgraph feature["src/features/NAME"]
    P["presentation: screens and hooks"] --> S["service: use cases"]
    S --> D["domain: rules, no framework"]
    R["data: API calls and SQL"] -.implements the port of.-> S
    R --> D
  end
  P --> DS["design-system"]
  R --> DB["database: SQLite"]
  R --> NET["packages/networking"]
  boot --> R
  boot --> NAT["modules/moneta-device: Swift and Kotlin"]
```

These borders are not a convention, a script enforces them: the domain has no framework code, screens never touch the database, secure storage, the network or a native module, and money is never a `number`.

**Stack:** Expo SDK 58, React Native 0.88 (New Architecture), strict TypeScript, Expo Router, TanStack Query, zod, expo-sqlite, FlashList, i18next, Jest with Testing Library, Maestro, GitHub Actions, and a native module of its own in Swift and Kotlin.

## System design

### One token renewal for many requests

Ten requests that fail at once renew the session once, and none goes out in the name of the next person who signs in ([ADR 007](docs/adr/007-one-renewal-per-session.md)).

```mermaid
sequenceDiagram
  participant A as Request A
  participant B as Request B
  participant S as Session
  participant Bank
  A->>Bank: GET with token 1
  B->>Bank: GET with token 1
  Bank-->>A: 401
  A->>S: renew
  Bank-->>B: 401
  B->>S: renew (waits for the same one)
  S->>Bank: refresh, once
  Bank-->>S: token pair 2
  S->>S: save in Keychain or Keystore, then use
  A->>Bank: repeat with token 2
  B->>Bank: repeat with token 2
```

### The screen reads the phone, the network fills it

```mermaid
flowchart LR
  Screen -- reads --> SQLite
  SQLite -- rows --> Screen
  Screen -- asks to refresh --> Service
  Service -- request --> Bank
  Bank -- page --> Service
  Service -- one transaction --> SQLite
```

One path to the screen, so online and offline cannot differ. The bank pages each account separately, so the merged list stops where one account's data ends instead of showing a silent gap ([ADR 010](docs/adr/010-sqlite-one-file-per-person.md), [ADR 011](docs/adr/011-one-list-without-holes.md)).

### App lock

```mermaid
stateDiagram-v2
  [*] --> Locked: start, lock is on
  Open --> Covered: app leaves the screen
  Covered --> Open: back within 30 seconds
  Covered --> Locked: away 30 seconds or more
  Locked --> Open: face, finger or passcode
  Locked --> SignIn: log out
```

### When things fail

| What happens                  | What the person sees                                               |
| ----------------------------- | ------------------------------------------------------------------ |
| No connection                 | Saved rows, their age, and "Try again"                             |
| The bank refuses a search     | What was found stays, with its age                                 |
| A row cannot be shown exactly | It is left out, and the screen says so. An amount is never guessed |
| The saved file is damaged     | It is thrown away and filled again from the bank                   |
| The session ends              | The sign-in screen, with the reason                                |

## Performance

Release builds, 10,200 transactions, on a simulator and an emulator (no real phone). Method and all numbers: [docs/performance.md](docs/performance.md).

| What measuring changed                             | Before       | After       |
| -------------------------------------------------- | ------------ | ----------- |
| iOS start: first JavaScript to balances            | 1.06 s       | 0.25 s      |
| Grouping rows near the end of the list             | 127 ms       | 7 ms        |
| A quick scroll waiting for older rows              | 1.0 s        | 0.08 s      |
| List memory, FlatList to FlashList (iOS / Android) | 170 / 251 MB | 84 / 129 MB |

FlashList was chosen for memory, not speed: frame times were about the same.

## Quality and code review

Every change passes `pnpm check` (types, lint, format, architecture, size of native files, translations, tests). `pnpm check:selftest` breaks each rule on purpose and fails if a check stays silent. CI adds a bundle check, a secret scan and a vulnerability scan.

Each module then got AI-assisted review rounds by a reviewer that did not write the code. A finding is fixed together with a test that fails without the fix. Some of what review and devices caught, which the first tests did not:

| Found                                                            | Fix                                                                   |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| At the largest text size a merchant name was one letter wide     | Name and amount stack; an amount never breaks mid-number              |
| A search lost results when the bank could not be asked again     | The answer stays, with its age                                        |
| The app crashed in 11 of 12 starts on Android 10                 | Fixed, then 0 of 12; old systems are now checked after native changes |
| Rows in the list overlapped by one pixel                         | The separator takes no height                                         |
| The filter "from this day" missed rows of that day               | Fixed across time zones                                               |
| The package manager had 11 high advisories that no scan reported | Upgraded; new packages must be three days old                         |

## Decisions

Each record says what was chosen, what was turned down and why.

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

## Known limits

- The bank searches in English only, so an Arabic word finds nothing.
- With the largest text of Android the system's tab bar cuts "Transactions" short. A new text size changes the header and the tab names only when the app starts again.
- On Android the calendar and the search field follow the language of the phone, not the one chosen in the app.
- What was typed, a search and a filter are lost when the lock closes.
- No certificate pinning, and the file on the phone is not encrypted by the app itself.

## License

All rights reserved. You may read the code, not reuse it. See [LICENSE](LICENSE).
