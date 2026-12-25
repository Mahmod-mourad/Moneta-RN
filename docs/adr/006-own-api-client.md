# 006: A small API client of our own, in a package that knows nothing about the app

**Date:** 2026-12-25
**Status:** Accepted. On the Android emulator each kind of failure was caused in the mock bank and seen on screen. On the iOS simulator only the working case and a wrong password were.

## Context

Every feature from here on talks to a server. A banking app has to be careful in ways a plain `fetch` is not: a payment must not be sent twice, a token must not reach another host, a log must not hold a token, and each failure must tell the screen what to do next.

## Decision

`packages/networking` is a workspace package with one entry point. It has no dependency, not even on React Native. The app gives it the address, the place where tokens are kept and the request that renews them.

- **A request says where it goes in parts:** `['accounts', id, 'transactions']`. Each part is escaped, and `..` is refused, so an id cannot change the address.
- **Each request brings a `parse` function.** An answer that does not fit is a `decoding` failure at the edge, not an `undefined` on a screen.
- **Failures are one closed list** (`ApiFailure`). They never hold the message of the server, the request or a token.
- **Only `GET`, `PUT` and `DELETE` are repeated:** three attempts at most, waits that double with a random part, one repeat after a timeout. A longer `Retry-After` than four seconds goes to the person. `POST` is never repeated by the client.
- **A redirect is not followed**, because it could take the access token somewhere else.
- **The time limit covers the whole answer**, ten seconds by default.
- **A log line is built from a list of what is allowed:** id, method, path, attempt, time and outcome.

## Alternatives considered

- **Axios.** Rejected: interceptors would still have to be written for the shared renewal, the retry rules and the log, which is most of this package. It adds a dependency to the part that handles tokens.
- **Ky.** Closer, with retries and hooks built in. Rejected: a renewal that is shared between requests and tied to one session does not fit its hooks without keeping state next to it.
- **Retries in TanStack Query only.** Rejected: calls that are not queries would have none, and the rule "never repeat a `POST`" would live in the settings of a UI library. Its own retries are switched off, or a failed `GET` would be sent up to twelve times.

## Consequences

- Easier: the rules are plain functions with tests that need no phone.
- Harder: this code is ours to maintain.
- `fetch` gives one error for no connection, a wrong name and a bad certificate, so all three are called `offline`.
- Not done: certificate pinning, caching and uploads.

## Compared with the iOS app

The same chain as the Swift package: retry, then session, then log, then transport. There the compiler checks an answer through `Decodable`. TypeScript types are gone when the app runs, so here each request has to check its answer itself.

## Interview answer (60 seconds)

"I wrote a small client because the hard parts, one shared token renewal and never repeating a payment, have to be written on top of any library. It is a package without dependencies, so it is tested with a fake server in milliseconds. It gives back a closed list of failures, so a screen decides by kind and never shows a server message."
