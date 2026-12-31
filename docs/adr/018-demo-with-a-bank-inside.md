# 018: A demo build has the bank inside

**Date:** 2026-12-31
**Status:** Accepted

## Context

Somebody who wants to see this app has a few minutes. Today they need Node, a mock bank from a repository that is not public, and a development build. There is no public server, no paid Apple account and no Play account.

## Decision

- **A demo build answers its own requests.** With `EXPO_PUBLIC_DEMO=1` the API client gets a `fetch` that ends inside the app, in `src/bootstrap/demo/`. Everything above it is the app as it is: the session, the checks of each answer, SQLite, the state machine of a transfer, the signature.
- **It cannot be taken for the real one.** It has another name, another app id and another address, `demo.invalid`, which leads nowhere. The sign-in screen says that any email and password work. The assistant says that a script answers and not a model.
- **A normal build does not contain it.** The file is loaded behind a constant that the bundler removes. A check builds the release bundle and looks for a word that only this bank has.
- **GitHub builds it and opens it.** The workflow makes an APK and an app for the iOS simulator, signs in, looks through the screens in light English and dark Arabic, and keeps the pictures. The APK of a run can be downloaded.

## Alternatives considered

- **A server on a free plan.** It would show the real backend. Rejected for now: free servers sleep, and the first minute of the demo would be a spinner. It would also be a public login that somebody has to look after.
- **Mock Service Worker, or a recorded set of answers.** Rejected: a transfer has to change a balance and end a few seconds later. That needs a small bank with a state, and it is 300 lines.
- **A video only.** Less work, and nothing can break. Rejected as the only thing: it does not show that the app runs.

## Consequences

- The demo bank is a third place that knows the shapes of the API. A test runs the app against it, so a shape that changed is noticed.
- It checks no password and no signature, and forgets everything when the app is closed. It proves nothing about a server.
- An iPhone cannot install it. That needs a paid Apple account, so for iOS there is only the simulator build.
