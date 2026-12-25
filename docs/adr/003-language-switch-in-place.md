# 003: The language and the layout direction change in place, without a restart

**Date:** 2026-12-25
**Status:** Accepted

## Context

The app is in English and Arabic, and the person picks one in Settings or follows the phone. Changing between them turns the whole layout around. React Native's own switch for this, `I18nManager.forceRTL`, is meant to be followed by a restart: JavaScript reads the direction once, when the app loads. The usual advice is to reload the app.

What the installed sources say (React Native 0.88, react-native-screens 4.31, Expo Router 58): every view takes its direction from the style of the views around it, and both platforms hand that direction to the native view. Headers take it from the router's `LocaleProvider`, and the native tab bar takes it as a prop.

## Decision

- `Shell` in `src/bootstrap/App.tsx` tells the direction to four places: the outermost view (`DirectionProvider`), the headers (`LocaleProvider`), the tab bar, and the switches of iOS. React Native mirrors the view around a `UISwitch` and not the switch itself, so "off" looked like "on". A few lines in `modules/moneta-device` tell it.
- `followLanguage` changes the words and the direction in one step when the person picks a language, and when the app comes back to the front and the phone's language is another one.
- `I18nManager` is still set, for whatever React Native draws outside our outermost view.
- Scroll views that go up and down are not mirrored on iOS (`useVerticalScroll`). React Native mirrors a right-to-left scroll view with a transform, so that a sideways list starts on the right. Since iOS 26 the system draws the large title inside the scroll view, and there it came out as mirror writing. Only the content is given the direction.
- Both languages are declared to the system, so the app's page in the phone's settings offers them too.

## Alternatives considered

- **Restart once when the direction changes.** Built first, then removed. It needed a marker against endless restarts, a time limit for a restart that never comes, and a text that asks for one by hand. It lost whatever was typed. It would not have prevented the mirrored title either, which also appears when the app starts in Arabic.
- **`I18nManager` alone, applied at the next launch.** Rejected: until then the words are Arabic and the layout English.
- **The language page of the system settings only.** Rejected as the only way, because it sends the person out of the app. It works as a second way, as long as the choice in the app is "Phone language". A language that was picked in the app wins.

## Consequences

- Easier: one tap turns the app around. The person stays on the same screen, and a form keeps what was typed (`App.test.tsx`).
- Anything drawn outside our outermost view has to be given the direction by hand. React Native's `Modal` and the swipe rows of gesture-handler read it once at launch, so a modal in this app has to be a screen of the native stack. There is none yet.
- The tab bar takes its direction through `unstable_nativeProps`, which may change in a minor version of the SDK. `App.test.tsx` fails if it stops arriving.
- On iOS the scroll bar stays on the right in Arabic, where the system would put it on the left.
- Alerts and other windows of the system follow the phone, not the app.
- On Android in Arabic a drag that starts on a one-line text field does not scroll the page. In English it does, and so does a drag beside the field. React Native keeps the drag for a field that can still scroll sideways, and there Android says it can. No workaround for now.

## How it was checked

`.maestro/language.yaml` changes the language both ways on an iPhone simulator (iOS 27) and an Android emulator (API 34). The mirrored title was found on its first screenshot and explained in the debugger: the scroll view carried the transform `[-1, 0, 0, 1, 0, 0]` with the title inside it.

## Compared with the iOS app

The same behaviour as [ADR 003 there](https://github.com/Mahmod-mourad/Moneta-iOS/blob/main/docs/adr/003-in-app-language-switch.md), with more work. SwiftUI takes the direction from the environment in one line. Here four places are told, and scroll views need care.

## Interview answer (60 seconds)

"The usual answer in React Native is to force RTL and reload the app. I built that, and then read the source: direction is a layout style, and both platforms pass it on to the native views. So I set it on the root view, the navigation headers and the tab bar, and the app turns around live and keeps a half-typed form. On iOS the large title then came out in mirror writing. In the debugger I saw that React Native flips right-to-left scroll views with a transform, and that iOS 26 moved the title inside the scroll view. A vertical list needs no flip, so I turned it off there."
