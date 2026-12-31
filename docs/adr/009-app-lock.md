# 009: The lock takes the app away instead of covering it

**Date:** 2026-12-25
**Status:** Accepted, changed on 2026-12-26 after a security review: the cover on the way back, the prompt that waits, and the question before the lock is turned off. Checked on an iOS simulator with a simulated face and on Android emulators with a PIN, not on a phone.

## Context

A person hands over an unlocked phone, or leaves it on a table. The bank app must ask for its owner again: at launch, and after more than 30 seconds in the background. The picture in the app switcher must show no balances.

Three things go wrong easily:

- **The clock.** The time of day can be set back by hand. JavaScript's `performance.now()` cannot, but on Android it stands still while the phone sleeps, so an hour in a pocket can count as seconds.
- **"Not enrolled".** iOS uses that for a phone without Face ID that still has a passcode. Android uses it for a phone with no screen lock at all. Read the same way on both, one of them is a way in or a way to lock the owner out.
- **An error.** Storage may fail, or the prompt may not open.

## Decision

- **`SessionGate` shows either the app, or the lock screen, never both.** While it is locked the tabs do not exist, so Android's back button, a link or a screen reader finds nothing behind it.
- **The lock closes first and asks after**, when the app comes back. Until it has decided, native code keeps a plain cover over the app. JavaScript takes it away after the next picture is drawn, because it hears about the return later than the person sees it.
- **A prompt waits until the app is in front.** Android shows none for an app that is away and never answers, and the lock could not be opened again.
- **Elapsed time comes from our native module:** `elapsedRealtime` on Android, `CLOCK_MONOTONIC_RAW` on iOS. Both go on during sleep and nobody can set them.
- **"No screen lock" comes from our native module too**, not from an error of the prompt. Only then the lock lets the person in, because such a phone protects nothing and could never be opened again.
- **Every doubt locks.** A setting that cannot be read counts as on. A prompt that fails keeps the lock closed. One case is different: when Android has lost the key, the library gives back nothing at all, and that counts as off. The tokens have the same key and are lost with it, so the app opens on the sign-in screen.
- **Face or finger first, then the passcode of the phone.** Log out is always possible from the lock screen.
- **Turning it on asks for the owner once**, so nobody turns on a lock they cannot open. Turning it off asks too. The Swift app does not, because that person is already inside the app. But a phone that was handed over for a minute would then stay open for good, and the owner would not know.
- **The place stays, what was typed does not.** The router starts from Home once the tabs are gone, so it is told the place again at that moment and not after unlocking. Home does not flash on the way back, and a link opened meanwhile wins. After a log out the next person starts on Home.
- **The app switcher** is covered by native code, on while somebody is signed in. On iOS a window of our own appears when the app stops being active, on Android a view when it is paused. On Android 13 and newer the recents picture is switched off, and before that `FLAG_SECURE` is set. JavaScript hears about the change after the system took the picture.

## Alternatives considered

- **A cover on top of the running app.** It would keep a half-filled form. Rejected: the screens below stay in the accessibility tree and react to back and to links, so each of them would need its own protection.
- **`Stack.Protected` of Expo Router.** Good for routes, and it also removes them. Rejected here: the lock can close at any moment on any screen, and one component above the navigator is easier to check than a condition on every group.
- **`FLAG_SECURE` on all Android versions.** Rejected: it also stops screenshots, which people take of a transfer they made. Android 13 can hide only the recents picture.

## Consequences

- What a person was typing is lost when the lock closes, and so are a search and a chosen filter. For a transfer that is acceptable after 30 seconds away. The transfer module has to keep a payment whose result is unknown.
- The cover also shows for a moment when a system prompt or the notification centre opens on iOS. The sheet that approves a transfer is the exception: the review stays in sight behind it, and the cover comes when the app goes to the background. On Android 7 to 9 it shows in split screen too, over the half that is not in use, because the system pauses that half.
- Android 13 and newer hide the stored picture. Somebody who opens the recents screen straight from the app still sees the running app there until they leave it.
- There is no time limit while the app is open. The European rules for payment accounts (Regulation 2018/389, article 4) allow five minutes without activity. A real bank would need that too.
- This protects against somebody holding the phone. It does not protect the tokens: see ADR 008.

## How it was checked

| Step                         | iOS                                                 | Android                                           |
| ---------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| Away for 5 seconds           | stays open                                          | stays open                                        |
| Away for 33 seconds          | locked, asks at once                                | locked, asks at once                              |
| Prompt closed                | lock screen with Unlock and Log out                 | the same                                          |
| Wrong face or PIN            | stays locked                                        | stays locked                                      |
| Link opened while locked     | stays locked, opens after unlocking                 | stays locked                                      |
| App killed and started       | locked                                              | locked                                            |
| Log out while locked         | asks, then the sign-in screen                       | the same                                          |
| Link opened while signed out | stays on the sign-in screen, opens after signing in | stays on the sign-in screen                       |
| No face set up               | asks for the passcode                               | asks for the PIN                                  |
| No screen lock at all        | cannot be tried in a simulator                      | the app opens, and the switch is off and says why |

The passcode page of iOS is a page of the system. A simulator accepts any code there.

The Android column is Android 14. On Android 10 and Android 7 the PIN is asked for on a page of the system too, and the app is away meanwhile. The lock works the same there: closed after 33 seconds away, the lock screen after "Cancel", open after the PIN. On Android 10 the PIN took 36 seconds, and the app did not ask again. The recents screen shows an empty card.

## Compared with the iOS app

When it locks, and that the place stays, is the same, and it also lives in the Auth feature (its ADR 007). Turning the lock off asks for the owner here and not there. There one framework answers all questions. Here the two platforms use the same words for different things, which is why two answers come from a native module of ours.

## Interview answer (60 seconds)

"Three details make a lock a lock. The clock has to run while the phone sleeps, and on Android the JavaScript one does not. 'Not enrolled' means different things on the two platforms, so I ask the system directly whether a screen lock exists. And a doubt keeps the app closed. The one exception is written down: when Android has lost the key, the setting is gone, but so are the tokens, so the app opens on the sign-in screen."
