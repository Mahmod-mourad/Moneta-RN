# 004: The four tabs are the native tab bar, not one drawn in JavaScript

**Date:** 2026-12-25
**Status:** Accepted, changed on 2026-12-26: a hidden tab does no work. Seen on an iOS simulator and an Android emulator, in both directions.

## Context

The app has four tabs: Home, Transactions, Transfer and Settings. It should look and behave like each platform. Expo Router in SDK 58 offers two ways, read from the installed package and its documentation:

- **Native tabs** (`expo-router/native-tabs`), drawn by the platform. SDK 58 moved them out of the `unstable-` import path. The documentation gives them no alpha or beta label. The prop used to set the direction is still named `unstable_nativeProps` and may change in a minor version.
- **JavaScript tabs** (`Tabs`), drawn by React Native.

## Decision

Native tabs, each with its own native stack. The route files only re-export; the tabs are declared in `src/bootstrap/AppTabs.tsx`.

**A hidden tab does no work** (`activityEnabled`, which puts each tab in a React `Activity`). It keeps its place, its rows and what was typed, but its effects stop. So the app asks the bank only for the tab that is open, and a tab that is opened again asks for whatever is older than 30 seconds. Without this all four tabs loaded at launch and never asked again when the person came back to one.

## Alternatives considered

- **JavaScript tabs.** Rejected: they imitate the platform bar and have to be kept looking like it by hand, on each new OS version. They were the better choice if the app needed a custom bar, which the design rules out.

## Consequences

- Easier: the platform draws the bar, with its own material, sizes and accessibility.
- On iOS the bar follows the direction of the phone, not the forced one, so the app passes `direction` through `unstable_nativeProps`.
- On Android the Material icons need `expo-symbols`. Material also hides the names of the other tabs when there are four or more, so `labelVisibilityMode` is set to `labeled`.
- A test id on a tab reaches Maestro on Android, but not on iOS 27 (tried on 2026-12-25 with react-native-screens 4.31: the bar shows only names). So the flows tap a tab by its name on both, as a person does.
- Limits stated in the documentation: at most 5 tabs on Android, no native tabs inside native tabs, and no adding or removing tabs while the app runs.
- An effect runs again each time its tab is opened, and not only once. A screen that starts something in an effect has to expect that.
- Less control over the look. On iOS 26 the background settings of the tab bar are ignored.
- On iOS 26.0 the name of a tab that was never opened sits too low, and a long one is cut (seen on a simulator on 2026-12-26). `react-native-screens` builds the bar in an older way there, and in another one from 26.1 on. Not worked around: it is that one version, and the icons and the spoken names are right.

## Compared with the iOS app

Same answer. The Swift app uses SwiftUI's `TabView` with SF Symbols, which is the platform bar. No iOS ADR was needed there, because nothing else was on the table.

## Interview answer (60 seconds)

"I used the native tab bar, so each platform draws its own and keeps it current. The price is less control and some limits, and on iOS I have to pass the layout direction to it myself through a prop that may still change."
