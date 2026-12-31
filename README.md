# Moneta (React Native)

A demo banking app for iOS and Android, built with Expo and React Native. **All data is mock data. There is no real bank and no real money.**

[Architecture](#architecture) · [System design](#system-design) · [Performance](#performance) · [Quality and code review](#quality-and-code-review) · [Decisions](#decisions) · [Run it](#run-it)

**1,697 tests · 20 decision records · 17 end-to-end flows on both platforms · native code in Swift and Kotlin · CI with secret and vulnerability scans**

**iOS**

![iOS: signing in, the balances, all transactions in one list, the filter in dark Arabic, and one transaction](docs/screenshots/03-ios.png)

**Android**

![Android: the same five screens](docs/screenshots/03-android.png)

**A transfer: the price, what is on its way, an answer that was lost, and Arabic (iOS, then Android)**

![iOS: the review with the rate and the fee, the transfer on its way, the screen after an answer was lost, and the review and result in Arabic](docs/screenshots/04-ios.png)

![Android: the same screens](docs/screenshots/04-android.png)

**A note on a payment, and a question about money, in the demo build (iOS, then Android)**

![iOS: a payment with a note and a tag, the screen that writes them, the answer to a question in English and in Arabic, and a payment in dark Arabic](docs/screenshots/06-ios.png)

![Android: the same screens](docs/screenshots/06-android.png)

**Status:** sign-in, app lock, balances, transactions, notes, transfers, the assistant and error reports are done. It was run on simulators with iOS 26 and 27 and on emulators with Android 7, 10 and 14, not on a real phone. Transfers were run on iOS 27 and Android 14 only. So far the Secure Enclave and the secure hardware of an Android phone were never used: the simulator and the emulator sign with a key in software, and the app says so on the screen. The same app in Swift, which is finished, is [Moneta-iOS](https://github.com/Mahmod-mourad/Moneta-iOS).

## What it does

|                                |                                                                                                                                                                                              | Read more                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **A transfer is sent once**    | A quote, a review, then one transfer with one key, saved on the phone before it is sent. When the answer is lost, the app asks the bank before it sends anything again, also after a restart | [ADR 013](docs/adr/013-saved-transfer.md), [014](docs/adr/014-unknown-outcome.md) |
| **Approved by a signature**    | A face or finger unlocks a key in the phone, and the key signs this amount to this IBAN. The bank refuses one changed byte. A PSD2-style design, for a mock bank                             | [ADR 015](docs/adr/015-signing-module.md)                                         |
| **One list of all accounts**   | The bank pages each account on its own. The list stops where the data of one account ends, so it never hides a missing month                                                                 | [ADR 011](docs/adr/011-one-list-without-holes.md)                                 |
| **Search and filter**          | The bank searches, and an old answer never replaces a newer one. Filters and order are SQL on the phone                                                                                      | [ADR 011](docs/adr/011-one-list-without-holes.md)                                 |
| **Works without a connection** | Screens read from SQLite and the network only fills it. What is old says how old it is                                                                                                       | [ADR 010](docs/adr/010-sqlite-one-file-per-person.md)                             |
| **Notes without a connection** | A note, tags or another category are saved on the phone and sent later, once. Changes from two phones are joined, and the person is asked only when both wrote the same note                 | [ADR 019](docs/adr/019-notes-are-edited-offline.md)                               |
| **10,200 rows**                | Scrolled in release builds on both platforms and compared with `FlatList`                                                                                                                    | [Performance](docs/performance.md)                                                |
| **One session**                | Ten requests that need a new token share one renewal, and none goes out in the name of the next person                                                                                       | [ADR 007](docs/adr/007-one-renewal-per-session.md)                                |
| **Ask about your money**       | A question in plain words. The words of the answer are the model's, and every amount beside them is the bank's. The answer comes in pieces and can be stopped                                | [ADR 016](docs/adr/016-assistant-screen.md)                                       |
| **Errors are not silent**      | A tab that breaks leaves the others alone. The phone keeps a report without any words or amounts, and with the id that finds the request on the servers                                      | [ADR 017](docs/adr/017-error-reports.md)                                          |
| **App lock**                   | Face, finger or the passcode of the phone. The cover in the app switcher and the clock are a small native module in Swift and Kotlin                                                         | [ADR 009](docs/adr/009-app-lock.md)                                               |
| **English and Arabic**         | Changed in the app without a restart, and the layout turns with the language                                                                                                                 | [ADR 003](docs/adr/003-language-switch-in-place.md)                               |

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
  boot --> NAT["modules/moneta-device and moneta-signer: Swift and Kotlin"]
```

These borders are not a convention, a script enforces them: the domain has no framework code, screens never touch the database, secure storage, the network or a native module, and money is never a `number`.

**Stack:** Expo SDK 58, React Native 0.88 (New Architecture), strict TypeScript, Expo Router, TanStack Query, zod, expo-sqlite, FlashList, i18next, Jest with Testing Library, Maestro, GitHub Actions, and two native modules of its own in Swift and Kotlin.

## System design

### Money is sent once

```mermaid
sequenceDiagram
  participant App
  participant Phone as Key in the phone
  participant Disk
  participant Bank
  App->>Phone: sign quote, account, amount, IBAN and key
  Phone-->>App: signature, after a face or finger
  App->>Disk: save the transfer and its key
  Note over App,Disk: not saved, nothing is sent
  App->>Bank: POST /transfers
  Bank--xApp: the answer is lost
  App->>Bank: is there a transfer with this key?
  Bank-->>App: yes, this one
```

The flow is a state machine: every pair of its 10 states and 20 events is tested against a table ([ADR 012](docs/adr/012-transfer-state-machine.md)). The bank answers a key it has seen with the same transfer. More in [Architecture](docs/architecture.md#sending-money).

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

| What happens                   | What the person sees                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| No connection                  | Saved rows, their age, and "Try again"                                                 |
| The bank refuses a search      | What was found stays, with its age                                                     |
| A row cannot be shown exactly  | It is left out, and the screen says so. An amount is never guessed                     |
| The saved file is damaged      | It is thrown away and filled again from the bank                                       |
| No answer to a transfer        | "It may have arrived". The form stays closed until the bank was asked                  |
| The transfer cannot be saved   | Nothing is sent, and the screen says so                                                |
| The session ends               | The sign-in screen, with the reason. Notes that were not sent wait for the same person |
| Two phones wrote the same note | Both versions, and a choice. Nothing is deleted before that                            |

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

| Found                                                                                              | Fix                                                                   |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| At the largest text size a merchant name was one letter wide                                       | Name and amount stack; an amount never breaks mid-number              |
| A search lost results when the bank could not be asked again                                       | The answer stays, with its age                                        |
| The app crashed in 11 of 12 starts on Android 10                                                   | Fixed, then 0 of 12; old systems are now checked after native changes |
| Rows in the list overlapped by one pixel                                                           | The separator takes no height                                         |
| The filter "from this day" missed rows of that day                                                 | Fixed across time zones                                               |
| Logging out while a transfer was being sent gave no warning, and it could then be paid twice       | It warns from the moment of sending                                   |
| On Android a transfer hung forever when the app left the screen before the fingerprint prompt      | It is answered as cancelled                                           |
| With a slow bank, the question for a face could open over another tab, without the amount in sight | The phone asks only while the review is on the screen                 |
| The package manager had 11 high advisories that no scan reported                                   | Upgraded; new packages must be three days old                         |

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
- [012 The transfer is a state machine, and the screen only draws it](docs/adr/012-transfer-state-machine.md)
- [013 One key for each confirmed transfer, saved before it is sent](docs/adr/013-saved-transfer.md)
- [014 "Nobody knows" is an answer, and it closes the form](docs/adr/014-unknown-outcome.md)
- [015 A key in the phone signs the exact transfer](docs/adr/015-signing-module.md)
- [016 The words are the model's, the amounts are the bank's](docs/adr/016-assistant-screen.md)
- [017 Errors are written down on the phone, without their words](docs/adr/017-error-reports.md)
- [018 A demo build has the bank inside](docs/adr/018-demo-with-a-bank-inside.md)
- [019 What a person writes is saved first, sent later, and joined field by field](docs/adr/019-notes-are-edited-offline.md)
- [020 A push says which transfer, and nothing else](docs/adr/020-a-push-opens-one-transfer.md)

## Run it

**Without a server:** the workflow [Demo](.github/workflows/demo.yml) builds an app that has a small bank inside, for Android and for the iOS simulator. The files are with its last run. More in [Builds](docs/release.md).

**From the code:**

Needs Node 26 (or 24.3 and newer 24), pnpm 10, and Xcode or the Android SDK.

```bash
pnpm install
pnpm ios       # or: pnpm android
```

Both start a development build. The first one downloads a lot, see [Toolchain](docs/TOOLCHAIN.md).

The app signs in to a small mock bank, a Node project of mine (`Moneta-Mock-API`) that is not published yet. The app also passes its [live test](src/bootstrap/live-bank.test.ts) against my backend in NestJS, which is not published yet either: `LIVE_BANK_URL=… pnpm test:live`. Start the mock bank first, in its folder:

```bash
PORT=3111 npm start
adb reverse tcp:3111 tcp:3111   # Android only
```

The demo person is `demo@moneta.test` with the password `moneta-demo-pass`. `EXPO_PUBLIC_BANK_URL` points the app at another address. A release build starts only with an `https://` address.

## Known limits

- The bank searches in English only, so an Arabic word finds nothing. It does not search in notes and tags.
- Notes are sent while the app is open, not in the background.
- With the largest text of Android the system's tab bar cuts "Transactions" short. A new text size changes the header and the tab names only when the app starts again.
- On Android the calendar and the search field follow the language of the phone, not the one chosen in the app.
- A search and a filter are lost when the lock closes. A transfer that was not confirmed stays until the app is closed or the person logs out.
- The mock bank still takes a transfer without a signature, because the Swift app sends none. A real bank would have to refuse it.
- A signature proves what the app asked for, not what the person saw. Face ID shows no amount on its sheet.
- The assistant needs the backend, or the demo. The mock bank has none, and then the app says so.
- An error report stays on the phone until its owner shares it. A crash in native code is not seen.
- No certificate pinning, and the file on the phone is not encrypted by the app itself.

## License

All rights reserved. You may read the code, not reuse it. See [LICENSE](LICENSE).
