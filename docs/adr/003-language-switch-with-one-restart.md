# 003: The language switches inside the app, with one restart when the direction changes

**Date:** 2026-12-25
**Status:** Proposed. Nothing here has run on a device or an emulator yet.

## Context

The app is in English and Arabic, and the person picks one in Settings or follows the phone. Words can change while the app runs. The layout direction cannot: in the installed React Native 0.88, `I18nManager.allowRTL` and `forceRTL` store a flag that is read when the app loads. On iOS the direction is forced, or allowed and taken from the language of the app. On Android it is read from the same flags and from the device.

`reloadAppAsync` from `expo` loads the JavaScript again. Its documentation comment says it works in release builds, not only in development.

## Decision

- The chosen language is saved first. The direction is then set, also when it does not change, so the next launch starts the same way.
- When the direction on screen differs from the wanted one, the app restarts itself once. This is checked at launch and after each change.
- Before the restart, the wanted direction is saved as a marker. If the app comes back and the direction is still wrong, it does not restart again. It shows the new words and asks the person to close and open the app.
- No restart happens when the marker cannot be saved, and none is retried when the restart itself fails.
- While a restart is pending at launch, nothing is drawn, so no frame has the wrong direction. After 3 seconds the app gives up waiting and draws.
- The native iOS tab bar follows the direction of the phone, so it is told the direction (ADR 004).

## Alternatives considered

- **Ask the person to close and open the app every time.** Rejected as the main path: it is work for them, and the screen is half turned until they do it. It stays as the fallback.
- **`expo-updates` reload, as the Expo localization guide shows.** Rejected: it adds a package for updates, which this app does not have, to do what `expo` already does.
- **Direction through a `direction` style on the root view, with no restart.** Rejected: native parts such as headers and tab bars do not follow a style, so parts of the screen would disagree.
- **Per-app language in the system settings only.** Rejected for the main path: it sends the person to another app.

## Consequences

- Easier: one tap changes language and direction, and a loop of restarts cannot happen.
- Harder: a change between English and Arabic loses whatever was on screen that was not saved. Text typed in a form is gone.
- Harder: the restart needs a store that outlives the app. Until the SQLite store is installed, storage is in memory and the app does not restart itself.
- When `expo-localization` is added, its config plugin must not set `supportsRTL` or `forcesRTL`, or the launch would override the choice made here.
- Unverified: that the first frame after the restart has the right direction on iOS and on Android; `reloadAppAsync` in a release build; the fallback text. React Native has open reports of direction not applying after a reload, so this is checked on both platforms before the status changes.

## Compared with the iOS app

A different answer from [ADR 003 there](https://github.com/Mahmod-mourad/Moneta-iOS/blob/main/docs/adr/003-in-app-language-switch.md). SwiftUI takes the direction from the environment, so the Swift app switches at once and keeps typed text. React Native reads the direction at load, so this app has to restart.

## Interview answer (60 seconds)

"Words can change live in React Native, but the layout direction is read when the app loads. So I save the choice, set the direction, and reload once. A saved marker makes sure it never loops: if the platform did not apply it, the app asks the person to reopen it. In SwiftUI I needed no restart at all, and the cost here is that unsaved input is lost."
