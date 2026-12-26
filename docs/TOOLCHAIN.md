# Toolchain

Checked on 2026-12-25 on one Mac (Apple silicon, 16 GB).

| Tool                | Version                                                            | Where it comes from                                              |
| ------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Node                | 26.13 (this project accepts 24.3 or newer 24, and 26 or newer)     | `.nvmrc`, `engines`                                              |
| pnpm                | 10.34.10                                                           | `packageManager`                                                 |
| Expo SDK            | 58.1.5                                                             | lock file                                                        |
| React Native, React | 0.88.2, 19.3.0                                                     | the versions SDK 58 is made for                                  |
| TypeScript          | 6.0.3                                                              | typescript-eslint 8 does not accept 6.1 or newer                 |
| ESLint              | 9.39.5, which is out of support                                    | eslint-plugin-react and -react-native do not accept 10 yet       |
| Xcode               | 27.3 (SDK 58 needs 26.4 or newer)                                  | installed                                                        |
| Java                | 17 (Zulu)                                                          | installed, also used by Maestro                                  |
| Android build       | compileSdk 37, targetSdk 36, build tools 37.0.0, NDK 27.1.12297006 | React Native's version catalog. Gradle downloads what is missing |
| Maestro             | 2.14.0                                                             | `brew install mobile-dev-inc/tap/maestro`                        |

A package is taken only when it is three days old (`pnpm-workspace.yaml`). The command `pnpm doctor`
belongs to pnpm itself, so Expo's check is `pnpm expo:doctor`.

react-native-gesture-handler, react-native-reanimated and react-native-worklets are not imported by
any file. Expo Router's drawer asks for them, and naming them holds them at the versions SDK 58 is
made for. Their native code is in the app: about 3.5 MB of the arm64 Android build.

The app is built for iOS 16.4 or newer and Android 7 (API 24) or newer. It was run only on the devices below.

| Device                                              | System                    | What ran on it                                          |
| --------------------------------------------------- | ------------------------- | ------------------------------------------------------- |
| Simulator "Moneta RN", iPhone 18 Pro                | iOS 27.2                  | All flows, and the release build                        |
| Emulator "moneta", Pixel 6 size, no Google services | Android 14 (API 34)       | All flows, and the release build                        |
| A simulator for one day, iPhone 16                  | iOS 26.0                  | The flow `transactions.yaml`                            |
| Two emulators for one day, same size                | Android 10 and 7 (29, 24) | By hand: starts, sign-in, list, filter, search and lock |

The old systems are worth a look after a change to native code. On Android 10 the app crashed in 11 of 12 starts, and nothing on Android 14 had shown it.

## How long a build takes

Development builds for one simulator and one emulator (arm64 only), measured once each.

| Build                   | iOS          | Android |
| ----------------------- | ------------ | ------- |
| First, with downloads   | 20 min       | 79 min  |
| Second, nothing changed | not measured | 62 s    |

Most of the first build was downloading over a slow connection, and the Android one had to start again after the network failed. It fetched the NDK, the build tools and about 400 MB of React Native libraries.

## What matters in SDK 58

- **R8 is on in Android release builds.** Native modules may need keep rules, so a development build proves little about a release build. Release builds were made for the [measurements](performance.md) and run on both devices, signed with the debug key.
- **Expo Modules 2.0 is in beta.** The modules here use the stable definition API.
- **iOS 27 needs the scene life cycle.** The generated project has it. A module that hooks into the app delegate has to follow it.
- **`react-native` types are strict.** Imports from `react-native/Libraries/*` are type errors.
- **Text direction follows `I18nManager` on iOS** and no longer the device language alone. The app sets it, see [ADR 003](adr/003-language-switch-in-place.md).
- `create-expo-app` may still produce an SDK 57 project. This repo was set up by hand on 58.

## Packages that are changed here

All of them are in `pnpm-workspace.yaml`, each with its reason. pnpm stops the installation when a new version no longer fits a patch.

- **`expo-symbols`, one line** (`patches/`). On Android it draws an icon as a letter, in a box of a fixed size. With large text the letter grew, the box did not, and the icon was cut off.
- **`expo-sqlite`, one line.** On iOS it looked for an extension at every start by opening every framework that is loaded, and held JavaScript up for about 0.8 s on the simulator. Now it looks when somebody asks ([numbers](performance.md#the-start-of-the-app)). This app has no extension.
- **Newer versions of three packages** that only build and test tools pull in, because of known vulnerabilities.

Sources: [Expo SDK 58 changelog](https://expo.dev/changelog/sdk-58), [Expo version table](https://docs.expo.dev/versions/v58.0.0/), `node_modules/react-native/gradle/libs.versions.toml`.

## Not verified

- iOS before 26, and Android 8, 9, 11, 12, 13, 15 and newer.
- Real phones, and iPads: the project allows them, but the app was never opened on one.
- What the React Compiler does in this SDK: the option is on, its effect was not measured.
