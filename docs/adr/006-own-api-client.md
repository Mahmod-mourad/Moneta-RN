# 006: A small API client of our own, in a package that knows nothing about the app

**Date:** 2026-12-25
**Status:** Accepted. Each kind of failure was caused in the mock bank and seen on screen, on an iOS simulator and an Android emulator.

## Context

Every feature from here on talks to a server. A banking app has to be careful in ways a plain `fetch` is not: a payment must not be sent twice, a token must not reach another host, a log must not hold a token, and each failure must tell the screen what to do next.

## Decision

`packages/networking` is a workspace package with one entry point. It has no dependency, not even on React Native. The app gives it the address, the place where tokens are kept and the request that renews them.

- **A request says where it goes in parts:** `['accounts', id, 'transactions']`. Each part is escaped, and `..` is refused, so an id cannot change the address.
- **Each request brings a `parse` function.** An answer that does not fit is a `decoding` failure at the edge, not an `undefined` on a screen. The features write these checks with zod. The package does not know that: it only reads the list of `issues` that such libraries share, to name the field.
- **Failures are one closed list** (`ApiFailure`). They never hold the message of the server, the request or a token.
- **Only `GET`, `PUT` and `DELETE` are repeated:** three attempts at most, waits that double with a random part, one repeat after a timeout. A longer `Retry-After` than four seconds goes to the person. This client does not repeat a `POST` after a failure (OkHttp below it can: [ADR 014](014-unknown-outcome.md)). The one exception is a 401: ADR 007 says why that is safe.
- **A redirect is not followed**, because it could take the access token somewhere else.
- **Every request says `Cache-Control: no-store`.** iOS and Android keep answers in a cache of their own, which log out does not clear. With a server that sends an `ETag` or a `max-age`, the next person on the phone could get the accounts of the one before.
- **The time limit covers the whole answer**, ten seconds by default.
- **A log line is built from a list of what is allowed:** id, method, path, attempt, time and outcome. An answer that does not fit gets a line of its own with the name of the field, never with its value. Only a development build writes the lines down.
- **The address must start with `https://` in a release build**, or the app does not start. On Android the system refuses plain HTTP there as well. The iOS project of Expo still allows it for addresses in the local network (`NSAllowsLocalNetworking`), so on iOS our own check is the only one for those.

## Alternatives considered

- **Axios.** Rejected: interceptors would still have to be written for the shared renewal, the retry rules and the log, which is most of this package. It adds a dependency to the part that handles tokens.
- **Ky.** Closer, with retries and hooks built in. Rejected: a renewal that is shared between requests and tied to one session does not fit its hooks without keeping state next to it.
- **Retries in TanStack Query only.** Rejected: calls that are not queries would have none, and the rule "never repeat a `POST`" would live in the settings of a UI library. Its own retries are switched off, or a failed `GET` would be sent up to twelve times.

- **Checks written by hand**, instead of zod. Rejected: each type would be written twice, once for TypeScript and once as code, and nothing notices when the two drift apart. With zod the type comes from the check. It stays out of the package, so the client has no dependency to keep up.

## Consequences

- Easier: the rules are plain functions with tests that need no phone.
- Harder: this code is ours to maintain.
- `fetch` gives one error for no connection, a wrong name and a bad certificate, so all three are called `offline`.
- Not done: certificate pinning, uploads, and a limit on the size of an answer.

## Compared with the iOS app

The same chain as the Swift package: retry, then session, then log, then transport. There the compiler checks an answer through `Decodable`. TypeScript types are gone when the app runs, so here each request has to check its answer itself.

## Interview answer (60 seconds)

"I wrote a small client because the hard parts, one shared token renewal and never repeating a payment, have to be written on top of any library. It is a package without dependencies, so it is tested with a fake server in milliseconds. It gives back a closed list of failures, so a screen decides by kind and never shows a server message."
