# 017: Errors are written down on the phone, without their words

**Date:** 2026-12-31
**Status:** Accepted. Tested with Jest. No crash of a release build has been read back yet.

## Context

When a screen breaks at somebody's home, nobody knows. A bank app cannot simply send everything to a crash service either: the message of an error can hold an amount, a name or a piece of an answer.

## Decision

- **A tab that breaks does not take the app with it.** Each tab has an error boundary, so the other tabs and the tab bar go on. The person can open the screen again. The lock and everything else above the tabs has a boundary of its own.
- **Three places are listened to:** a boundary, the global handler of React Native, and promises that nobody waited for. React Native follows those in development only, so in a release the app asks Hermes for them itself.
- **A report has no room for the message.** It holds the class of the error, places in the code, the version, the system and the id of the last request. The path of a bundle is cut down to the name of the file, because it has the id of the installation in it.
- **The report is written before the platform ends the app,** and at once, not in a promise that would never finish.
- **It stays on this phone.** Twenty at most, in Settings, where the person can read, share or delete them. They say nothing about a person, so they stay after a log out.
- **The id of the last request is the id of a trace.** The client begins a trace with each request (`traceparent`), with the digits of the request id. So one line of a report leads to what the servers did.

## Alternatives considered

- **Sentry.** It groups errors, counts phones and also sees native crashes. Rejected for now: it needs an account, and data would go to another company before anybody asked the person. The port is one function, `record`, so it can be added there.
- **Keep the message and remove amounts from it.** More useful for whoever repairs it. Rejected: a filter has to know every way a secret can look, and a list of what is allowed does not.
- **One boundary around the whole app.** Less to build. Rejected: a broken list of transactions would also close a transfer that is waiting for its answer.

## Consequences

- A crash in Swift, Kotlin or C++ is not seen. That needs the reports of the system or a service.
- Without the message some errors are harder to understand.
- To read the places of a release build somebody needs the source map of exactly that build: `npx metro-symbolicate <map> < report.txt`.
